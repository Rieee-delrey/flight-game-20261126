// The flight model and the sortie itself: throttle, pitch and bank into
// speed, altitude and position; rings, fuel, damage, landings and crashes.
// One fixed step, no frame-rate dependence, so a replay is a replay.
import {
  COURSE_LENGTH, DAMAGE, FUEL, PLANE, SCORE, STEP, VALLEY_HALF,
} from './config.js';
import { groundHeightAt, riverXAt } from './course.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FLY = 'fly';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_SCRAPE = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASHED = 8;
export const EVENT_COMPLETE = 16;
export const EVENT_LOW_FUEL = 32;
export const EVENT_STALL = 64;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createFlight(course, mission) {
  const state = {
    screen: SCREEN_TITLE,
    outcome: '',
    reason: '',
    mission,
    time: 0,
    timeLeft: mission.timeLimit,
    score: 0,
    ringsPassed: 0,
    ringsTotal: mission.rings,
    nextRing: 0,
    fuel: mission.fuel,
    damage: 0,
    best: 0,
    message: '',
    messageTimer: 0,
    lowFuelWarned: false,
    hasLifted: false,
    plane: {
      s: 0, x: 0, y: 0, heading: 0, bank: 0,
      speed: 0, throttle: 0, pitch: 0, vy: 0,
    },
  };

  function reset() {
    state.screen = SCREEN_FLY;
    state.outcome = '';
    state.reason = '';
    state.time = 0;
    state.timeLeft = mission.timeLimit;
    state.score = 0;
    state.ringsPassed = 0;
    state.nextRing = 0;
    state.fuel = mission.fuel;
    state.damage = 0;
    state.message = '';
    state.messageTimer = 0;
    state.lowFuelWarned = false;
    state.hasLifted = false;
    state.plane = {
      s: 0, x: 0, y: 0, heading: 0, bank: 0,
      speed: 0, throttle: 0, pitch: 0, vy: 0,
    };
    for (const ring of course.rings) {
      ring.passed = false;
      ring.scraped = false;
    }
  }

  function flash(text, seconds = 2.2) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function finish(outcome, reason) {
    state.screen = SCREEN_OVER;
    state.outcome = outcome;
    state.reason = reason;
    if (state.score > state.best) state.best = state.score;
  }

  function landBonus() {
    const fuelBonus = Math.round(state.fuel) * SCORE.fuelPerPoint;
    const timeBonus = mission.timeLimit > 0 ? Math.round(state.timeLeft) * SCORE.dashSecond : 0;
    state.score += SCORE.landing + fuelBonus + timeBonus;
    return { fuelBonus, timeBonus };
  }

  function step(dt, input) {
    if (state.screen !== SCREEN_FLY) return EVENT_NONE;
    const p = state.plane;
    let events = EVENT_NONE;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    if (mission.timeLimit > 0) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        finish('finished', 'Out of time — the valley keeps its secrets.');
        return EVENT_COMPLETE;
      }
    }

    // Throttle: keys nudge it, the wheel sets it outright, and a dry
    // tank kills it. Keys win over the wheel while they are held.
    const held = input.throttleHeld();
    if (held !== 0) p.throttle = clamp(p.throttle + held * dt * 0.6, 0, 1);
    else {
      const wheel = input.throttleSet();
      if (wheel !== null && wheel !== undefined) p.throttle = clamp(wheel, 0, 1);
    }
    if (state.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 2);
    if (input.brake()) p.throttle = Math.max(0, p.throttle - dt * 1.5);

    // Speed chases the throttle; drag wins when the lever is back.
    const targetSpeed = p.throttle * PLANE.maxSpeed;
    const rate = targetSpeed > p.speed ? PLANE.accel : PLANE.drag;
    p.speed += clamp(targetSpeed - p.speed, -rate * dt, rate * dt);
    if (input.brake()) p.speed = Math.max(0, p.speed - 16 * dt);

    // Pitch and lift: the wing only flies when it has air over it, and
    // past 36 m/s she lifts herself off the strip even hands-off.
    const pitchIn = input.pitch();
    const lift = (p.speed - 30) * 0.14 + Math.max(0, p.speed - 36) * 0.3;
    const sink = p.speed < PLANE.stallSpeed ? (PLANE.stallSpeed - p.speed) * 0.9 : 0;
    p.pitch = lerp(p.pitch, pitchIn, Math.min(1, dt * 6));
    p.vy = p.pitch * PLANE.climbRate + lift - sink;
    p.y = clamp(p.y + p.vy * dt, 0, PLANE.maxAltitude);
    if (p.y > 8) state.hasLifted = true;
    if (p.speed < PLANE.stallSpeed && p.y > 1) events |= EVENT_STALL;

    // Bank turns the nose; the nose carries the plane across the valley.
    // Hands off the stick, she eases back to straight and level.
    const steer = input.steer();
    p.bank = lerp(p.bank, steer * 0.85, Math.min(1, dt * 5));
    p.heading += p.bank * PLANE.turnRate * dt;
    if (steer === 0) p.heading -= p.heading * Math.min(1, dt * 0.35);
    p.heading = clamp(p.heading, -0.5, 0.5);
    const prevX = p.x;
    const prevY = p.y;
    p.x += Math.sin(p.heading) * p.speed * dt + p.bank * p.speed * 0.22 * dt;
    const prevS = p.s;
    p.s += Math.cos(p.heading) * p.speed * dt;

    // Fuel burns with the throttle; a dry tank is a glider, not a plane.
    state.fuel = Math.max(0, state.fuel - p.throttle * FUEL.burn * dt);
    if (state.fuel <= 20 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      events |= EVENT_LOW_FUEL;
      flash('LOW FUEL — nurse her home', 3);
    }

    // Rings, in order: cross the plane of the ring and see where you were.
    const ring = course.rings[state.nextRing];
    if (ring && prevS < ring.s && p.s >= ring.s) {
      const t = (ring.s - prevS) / Math.max(p.s - prevS, 0.001);
      const crossX = lerp(prevX, p.x, t);
      const crossY = lerp(prevY, p.y, t);
      const dist = Math.hypot(crossX - ring.x, crossY - ring.y);
      if (dist < ring.r) {
        ring.passed = true;
        state.ringsPassed += 1;
        const centred = dist < ring.r * 0.45;
        state.score += SCORE.ring + (centred ? 25 : 0);
        if (mission.timeLimit > 0) state.timeLeft += 8;
        events |= EVENT_RING;
        flash(centred ? `DEAD CENTRE +${SCORE.ring + 25}` : `RING +${SCORE.ring}`);
      } else if (dist < ring.r + 7) {
        ring.scraped = true;
        state.damage = Math.min(100, state.damage + DAMAGE.scrape);
        events |= EVENT_SCRAPE;
        flash('RING CLIP — airframe damage', 2);
      } else {
        flash('RING MISSED');
      }
      state.nextRing += 1;
    }

    // The ground, the walls and the far strip decide how the sortie ends.
    const ground = groundHeightAt(p.x);
    const onFarStrip = p.s >= course.farRunway.s0 && p.s <= course.farRunway.s1;
    const onStartStrip = p.s >= course.startRunway.s0 && p.s <= course.startRunway.s1;
    if (p.y <= ground + 1.2 && p.speed > 1 && state.hasLifted) {
      const gentle = Math.abs(p.vy) < 7 && Math.abs(p.bank) < 0.4 && p.speed < 48;
      if ((onFarStrip || onStartStrip) && Math.abs(p.x) < 9 && gentle) {
        const bonus = landBonus();
        events |= EVENT_LANDED;
        flash(`TOUCHDOWN +${SCORE.landing}  FUEL +${bonus.fuelBonus}`, 3);
        finish(state.nextRing >= state.ringsTotal ? 'complete' : 'landed',
          state.nextRing >= state.ringsTotal
            ? `Course complete — every ring, wheels down. Fuel bonus +${bonus.fuelBonus}.`
            : `Down safe, but ${state.ringsTotal - state.nextRing} ring(s) unflown.`);
        return events | EVENT_COMPLETE;
      }
      state.damage = 100;
      events |= EVENT_CRASHED;
      finish('crashed', Math.abs(p.x) > VALLEY_HALF
        ? 'Into the rock — the valley walls do not forgive.'
        : p.speed >= 48
          ? 'Too fast for the dirt — she cartwheeled into the field.'
          : 'Belly landing in the rough — the airframe gave up.');
      return events;
    }

    // Rolling fast on the dirt past the end of a strip is a crash too.
    if (p.y <= 0.01 && p.speed > 1 && !state.hasLifted && !onStartStrip && !onFarStrip) {
      state.damage = 100;
      events |= EVENT_CRASHED;
      finish('crashed', 'Ran off the end of the strip into the rough.');
      return events;
    }

    // Flew past the end of the world without landing.
    if (p.s > COURSE_LENGTH + 260) {
      finish('finished', state.nextRing >= state.ringsTotal
        ? 'Course flown clean — but no landing, no bonus.'
        : 'Past the valley with rings still unflown.');
      return events | EVENT_COMPLETE;
    }

    if (state.damage >= 100) {
      events |= EVENT_CRASHED;
      finish('crashed', 'Airframe failure — too many hard knocks.');
      return events;
    }
    return events;
  }

  return { state, reset, step, flash };
}

/**
 * A steady pilot for the title screen and the staged screenshots: aim at
 * the next ring, ease off near the far strip, and flare onto the runway.
 */
export function autopilotInput(flight, course) {
  const { state } = flight;
  const p = state.plane;
  const ring = course.rings[state.nextRing];
  let targetX = 0;
  let targetY = 26;
  let throttle = 0.72;
  let brake = false;
  const far = course.farRunway;
  if (ring && p.s < far.s0 - 420) {
    targetX = ring.x;
    targetY = ring.y;
  } else {
    // Final: ride a shallow glidepath — about 6 m down for every 100 m
    // forward — aimed 80 m into the strip, so she settles on the
    // numbers instead of the grass before them. Bleed speed as it nears.
    targetX = 0;
    targetY = Math.max(0, (far.s0 + 80 - p.s) * 0.06);
    throttle = p.s > far.s0 - 160 ? 0.38 : 0.55;
    if (p.s > far.s0 - 40 && p.speed > 36) brake = true;
  }
  const steer = clamp((targetX - p.x) / 16 - p.heading * 1.4, -1, 1);
  let pitch = clamp((targetY - p.y) / 8, -1, 1);
  if (p.s > far.s0 - 420) pitch = clamp(pitch, -0.5, 0.5);
  return {
    steer: () => steer,
    pitch: () => pitch,
    throttleHeld: () => 0,
    throttleSet: () => throttle,
    brake: () => brake,
  };
}

export { riverXAt, STEP };
