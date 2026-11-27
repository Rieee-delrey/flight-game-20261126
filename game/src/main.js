// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title (with a demo flight behind it), fly, paused and over.
//
// ?seed=N fixes the course. ?shot=start|play|land|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, MISSIONS, STEP } from './config.js';
import { createCourse } from './course.js';
import {
  ACTION_CONFIRM, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3,
  ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import {
  EVENT_COMPLETE, EVENT_CRASHED, EVENT_LANDED, EVENT_LOW_FUEL,
  EVENT_RING, EVENT_SCRAPE, SCREEN_FLY, SCREEN_OVER, SCREEN_PAUSED,
  SCREEN_TITLE, autopilotInput, createFlight,
} from './flight.js';
import { createAudio } from './audio.js';
import { drawWorld } from './render.js';
import { drawHud, drawScreens, drawTitle } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const input = createInput(canvas);

let missionIndex = 0;
let course = createCourse(seed, MISSIONS[missionIndex]);
let flight = createFlight(course, MISSIONS[missionIndex]);
let demo = createFlight(createCourse(seed, MISSIONS[0]), MISSIONS[0]);
demo.reset();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

let best = readBest();

// A handle for automated playtests: the live flight and course, read-only
// from outside. It changes nothing on screen and ships with the game.
window.__ridge = {
  get flight() { return flight; },
  get course() { return course; },
  get demo() { return demo; },
};

function startMission(index) {
  missionIndex = index;
  course = createCourse(seed, MISSIONS[missionIndex]);
  flight = createFlight(course, MISSIONS[missionIndex]);
  flight.state.best = best;
  flight.reset();
  audio.unlock();
  audio.click();
  announce(`Flying ${MISSIONS[missionIndex].name}. Throttle up with W, steer with the arrow keys.`);
}

function backToTitle() {
  flight.state.screen = SCREEN_TITLE;
  demo = createFlight(createCourse(seed, MISSIONS[0]), MISSIONS[0]);
  demo.reset();
  announce('Ridge Runner. Press 1, 2 or 3 to pick a mission.');
}

function announce(message) {
  status.textContent = message;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
}

window.addEventListener('resize', resize);
resize();

/** Fit the 1280x720 logical field into the canvas, letterboxed. */
function fitTransform() {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
}

function draw(flightToDraw, time, withHud = true) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10141e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  fitTransform();
  // On the title screen the world is only a backdrop for the cards: hide
  // the plane and the next ring's distance label, which used to show
  // through the mission cards (a stray "420 m" over the title) and hide
  // the plane behind the instruction lines. The staged title screenshot
  // goes through here, not through drawTitleFrame.
  const worldOpts = flightToDraw.state.screen === SCREEN_TITLE
    ? { hidePlane: true, hideRingLabels: true }
    : {};
  drawWorld(ctx, course, flightToDraw, time, worldOpts);
  if (withHud && (flightToDraw.state.screen === SCREEN_FLY || flightToDraw.state.screen === SCREEN_PAUSED)) {
    drawHud(ctx, flightToDraw, time);
  }
  drawScreens(ctx, flightToDraw, best);
}

function handleAudioEvents(events) {
  if (events & EVENT_RING) audio.ring();
  if (events & EVENT_SCRAPE) audio.scrape();
  if (events & (EVENT_CRASHED | EVENT_LANDED)) audio.thud();
  if (events & EVENT_LOW_FUEL) audio.click();
}

function runShot(name) {
  const scene = stageShot(name, flight, course);
  flight.state.best = best;
  let painted = 0;
  function paint() {
    draw(flight, 8.4);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (flight.state.screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) startMission(0);
      else if (actions & ACTION_MISSION_2) startMission(1);
      else if (actions & ACTION_MISSION_3) startMission(2);
      else if (actions & ACTION_CONFIRM) startMission(0);
      return;
    }
    if (actions & ACTION_PAUSE && flight.state.screen === SCREEN_FLY) {
      flight.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && flight.state.screen === SCREEN_PAUSED) {
      flight.state.screen = SCREEN_FLY;
      announce('Flying.');
    } else if (actions & ACTION_CONFIRM && flight.state.screen === SCREEN_OVER) {
      if (flight.state.score > best) {
        best = flight.state.score;
        saveBest(best);
      }
      backToTitle();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += elapsed;
    handleActions();
    accumulator += elapsed;

    if (flight.state.screen === SCREEN_TITLE) {
      // A demo flight drifts down the valley behind the title cards.
      while (accumulator >= STEP) {
        demo.step(STEP, autopilotInput(demo, demoCourse()));
        accumulator -= STEP;
        if (demo.state.screen === SCREEN_OVER) {
          demo = createFlight(createCourse(seed, MISSIONS[0]), MISSIONS[0]);
          demo.reset();
        }
      }
      drawTitleFrame(time);
      return;
    }

    if (flight.state.screen === SCREEN_FLY) {
      while (accumulator >= STEP) {
        const events = flight.step(STEP, input);
        handleAudioEvents(events);
        accumulator -= STEP;
        if (flight.state.screen !== SCREEN_FLY) break;
        if (events & EVENT_COMPLETE) {
          if (flight.state.score > best) {
            best = flight.state.score;
            saveBest(best);
          }
          announce(`Sortie over. Score ${flight.state.score}.`);
        }
      }
      audio.update(flight.state.plane.throttle, flight.state.plane.speed, true);
    } else {
      accumulator = 0;
      audio.update(0, 0, false);
    }
    draw(flight, time);
  }

  function demoCourse() {
    return demoCourseCache;
  }

  announce('Ridge Runner. Press 1, 2 or 3 to pick a mission.');
  requestAnimationFrame(frame);
}

// The demo flight needs its own course object, kept beside it.
let demoCourseCache = demo ? createCourse(seed, MISSIONS[0]) : null;

function drawTitleFrame(time) {
  // Title draws the demo world with no HUD, then the title cards over it.
  // The demo flight is only a backdrop here: hide its plane and the next
  // ring's distance label, which used to show through the mission cards
  // (a stray "420 m" over the title) and hide the plane behind the text.
  const savedCourse = course;
  course = demoCourseCache;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10141e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  fitTransform();
  drawWorld(ctx, course, demo, time, { hidePlane: true, hideRingLabels: true });
  drawTitle(ctx, best);
  course = savedCourse;
}

if (shot) runShot(shot);
else runGame();
