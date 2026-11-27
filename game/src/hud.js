// The instruments and the screens: HUD readouts, the artificial horizon,
// the compass and throttle, the title cards and the end-of-sortie panel.
// Everything is drawn, nothing is an image, so it all scales and stays
// readable when the screenshots shrink to a contact sheet.
import { FIELD, FONT, MISSIONS, PALETTE } from './config.js';
import { SCREEN_FLY, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './flight.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function readout(ctx, x, y, name, value, unit) {
  panel(ctx, x, y, 116, 56);
  label(ctx, name, x + 12, y + 19, 12, PALETTE.cyan);
  label(ctx, value, x + 12, y + 46, 24, PALETTE.text);
  label(ctx, unit, x + 104, y + 46, 12, PALETTE.cyan, 'right');
}

function bar(ctx, x, y, w, h, fraction, colour, name) {
  panel(ctx, x, y, w, h);
  const inner = Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, (w - 6) * inner, h - 6, 4);
  ctx.fill();
  label(ctx, name, x + 8, y + h - 8, 11, PALETTE.text);
}

function drawCompass(ctx, headingDeg) {
  const x0 = 1010;
  const y0 = 668;
  panel(ctx, x0 - 14, y0 - 34, 270, 52);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 - 14, y0 - 34, 270, 52);
  ctx.clip();
  const points = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  for (let deg = 0; deg < 360; deg += 15) {
    let rel = deg - headingDeg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    const x = x0 + 112 + rel * 1.5;
    if (x < x0 - 20 || x > x0 + 258) continue;
    const major = deg % 90 === 0;
    ctx.strokeStyle = major ? PALETTE.amber : PALETTE.cyan;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y0 - 8);
    ctx.lineTo(x, y0 + (major ? 2 : -2));
    ctx.stroke();
    const named = points.find(([_, d]) => d === deg);
    if (named) label(ctx, named[0], x, y0 - 12, 13, PALETTE.amber, 'center');
    else if (deg % 45 === 0) label(ctx, String(deg), x, y0 - 12, 10, PALETTE.cyan, 'center');
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 112, y0 - 30);
  ctx.lineTo(x0 + 112, y0 - 18);
  ctx.stroke();
  label(ctx, 'HDG', x0 - 8, y0 - 12, 11, PALETTE.cyan, 'right');
}

function drawAttitude(ctx, bank, pitch, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.5);
  const pitchPx = pitch * 26;
  ctx.fillStyle = '#5d6f9e';
  ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings on the ball.
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - r - 2, y);
  ctx.lineTo(x - 10, y);
  ctx.moveTo(x + 10, y);
  ctx.lineTo(x + r + 2, y);
  ctx.stroke();
  label(ctx, 'ATT', x, y + r + 16, 11, PALETTE.cyan, 'center');
}

export function drawHud(ctx, flight, time) {
  const { state } = flight;
  const p = state.plane;
  const knots = Math.round(p.speed * 1.94);
  const feet = Math.round(p.y * 3.28);
  let headingDeg = Math.round((360 + (p.heading * 180) / Math.PI) % 360);
  if (headingDeg === 360) headingDeg = 0;

  readout(ctx, 16, 14, 'SPEED', String(knots), 'KT');
  readout(ctx, 140, 14, 'ALTITUDE', String(feet), 'FT');
  readout(ctx, 264, 14, 'HEADING', String(headingDeg).padStart(3, '0'), 'DEG');

  // Mission, rings and score across the top centre.
  panel(ctx, 470, 14, 340, 56);
  label(ctx, state.mission.name, 640, 36, 15, PALETTE.amber, 'center');
  label(ctx, `RINGS ${state.ringsPassed}/${state.ringsTotal}    SCORE ${state.score}`, 640, 58, 13, PALETTE.text, 'center');
  if (state.mission.timeLimit > 0) {
    const left = Math.max(0, Math.ceil(state.timeLeft));
    label(ctx, `TIME ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 640, 78, 13, state.timeLeft < 30 ? PALETTE.red : PALETTE.cyan, 'center');
  }

  // Fuel and damage, top right.
  const fuelColour = state.fuel < 20 ? PALETTE.red : state.fuel < 45 ? PALETTE.amber : PALETTE.green;
  bar(ctx, 1020, 14, 150, 24, state.fuel / 100, fuelColour, `FUEL ${Math.round(state.fuel)}%`);
  bar(ctx, 1020, 44, 150, 24, state.damage / 100, PALETTE.red, `DMG ${Math.round(state.damage)}%`);

  // Bottom instruments.
  drawAttitude(ctx, p.bank, p.pitch, 76, 636, 42);
  panel(ctx, 600, 596, 80, 100);
  label(ctx, 'THR', 640, 612, 11, PALETTE.cyan, 'center');
  const thrH = 74 * p.throttle;
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.roundRect(624, 688 - thrH, 32, thrH, 4);
  ctx.fill();
  label(ctx, `${Math.round(p.throttle * 100)}%`, 640, 712, 12, PALETTE.text, 'center');
  drawCompass(ctx, headingDeg);

  // Centre flash message and warnings.
  if (state.messageTimer > 0 && state.message) {
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(16, 20, 30, 0.85)';
    ctx.strokeText(state.message, FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(state.message, FIELD.width / 2, 150);
  }
  if (state.fuel > 0 && state.fuel <= 20 && state.screen === SCREEN_FLY) {
    const blink = Math.sin(time * 6) > 0;
    if (blink) label(ctx, 'LOW FUEL', FIELD.width / 2, 190, 20, PALETTE.red, 'center');
  }
  if (p.speed < 17 && p.y > 2 && state.screen === SCREEN_FLY) {
    const blink = Math.sin(time * 8) > 0;
    if (blink) label(ctx, 'STALL — NOSE DOWN, THROTTLE UP', FIELD.width / 2, 190, 20, PALETTE.red, 'center');
  }
}

function missionCard(ctx, mission, x, y, w, selected) {
  ctx.fillStyle = selected ? 'rgba(255, 194, 61, 0.16)' : PALETTE.panel;
  ctx.strokeStyle = selected ? PALETTE.amber : PALETTE.panelEdge;
  ctx.lineWidth = selected ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 168, 10);
  ctx.fill();
  ctx.stroke();
  label(ctx, `[ ${mission.key} ]`, x + 20, y + 34, 14, PALETTE.cyan);
  label(ctx, mission.name, x + 20, y + 66, 24, PALETTE.text);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `600 13px ${FONT}`;
  wrapText(ctx, mission.tag, x + 20, y + 94, w - 40, 18);
  ctx.fillStyle = '#c9c2ae';
  ctx.font = `400 13px ${FONT}`;
  wrapText(ctx, mission.blurb, x + 20, y + 130, w - 40, 18);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  ctx.textAlign = 'left';
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawTitle(ctx, best) {
  ctx.fillStyle = 'rgba(12, 16, 28, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `800 64px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(16, 20, 30, 0.9)';
  ctx.strokeText('RIDGE RUNNER', FIELD.width / 2, 132);
  const titleGrad = ctx.createLinearGradient(0, 80, 0, 140);
  titleGrad.addColorStop(0, '#ffe9b8');
  titleGrad.addColorStop(1, PALETTE.amber);
  ctx.fillStyle = titleGrad;
  ctx.fillText('RIDGE RUNNER', FIELD.width / 2, 132);
  label(ctx, 'A dusk flight down the valley — rings, river, and one strip home', FIELD.width / 2, 168, 18, PALETTE.text, 'center');

  const cardW = 330;
  const gap = 24;
  const total = cardW * 3 + gap * 2;
  const x0 = (FIELD.width - total) / 2;
  MISSIONS.forEach((mission, i) => {
    missionCard(ctx, mission, x0 + i * (cardW + gap), 210, cardW, i === 0);
  });

  label(ctx, 'PRESS 1, 2 OR 3 — OR CLICK A CARD — TO FLY', FIELD.width / 2, 440, 18, PALETTE.amber, 'center');
  label(ctx, 'W / S throttle      Arrow keys steer and climb      Mouse steers, wheel sets throttle      Space airbrake      P pause      M mute', FIELD.width / 2, 478, 15, '#c9c2ae', 'center');
  label(ctx, 'Thread the gold rings. Mind the fuel. Land on the far strip for the bonus.', FIELD.width / 2, 506, 15, '#c9c2ae', 'center');
  if (best > 0) label(ctx, `BEST SCORE ${best}`, FIELD.width / 2, 548, 16, PALETTE.cyan, 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 16, 28, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  label(ctx, 'PAUSED', FIELD.width / 2, 340, 44, PALETTE.text, 'center');
  label(ctx, 'Press P or Esc to keep flying', FIELD.width / 2, 386, 18, PALETTE.cyan, 'center');
}

export function drawOver(ctx, flight) {
  const { state } = flight;
  // A lighter dim, and the panel over on the left: the first version
  // centred a big dark box over the landed plane, so the end screenshot
  // was mostly panel and the game behind it was a faint silhouette.
  // Now the plane and the strip stay visible on the right of the panel.
  ctx.fillStyle = 'rgba(12, 16, 28, 0.38)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const titles = {
    complete: 'COURSE COMPLETE',
    landed: 'DOWN SAFE',
    finished: 'SORTIE OVER',
    crashed: 'CRASHED',
  };
  const title = titles[state.outcome] || 'SORTIE OVER';
  const titleColour = state.outcome === 'crashed' ? PALETTE.red : PALETTE.amber;
  panel(ctx, 120, 150, 480, 400);
  label(ctx, title, 360, 210, 38, titleColour, 'center');
  ctx.fillStyle = '#c9c2ae';
  ctx.font = `400 16px ${FONT}`;
  ctx.textAlign = 'center';
  wrapText(ctx, state.reason, 160, 246, 400, 22);
  const rows = [
    ['SCORE', String(state.score)],
    ['RINGS', `${state.ringsPassed} / ${state.ringsTotal}`],
    ['TIME', `${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`],
    ['FUEL LEFT', `${Math.round(state.fuel)}%`],
    ['BEST', String(Math.max(state.best, state.score))],
  ];
  rows.forEach(([name, value], i) => {
    const y = 300 + i * 32;
    label(ctx, name, 170, y, 15, PALETTE.cyan);
    label(ctx, value, 550, y, 15, PALETTE.text, 'right');
  });
  label(ctx, 'Press Enter or click to fly again', 360, 516, 17, PALETTE.amber, 'center');
}

export function drawScreens(ctx, flight, best) {
  const { state } = flight;
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, best);
  else if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
  else if (state.screen === SCREEN_OVER) drawOver(ctx, flight);
}
