// The world on screen: a dusk chase view over the valley. The camera
// rides behind the plane and everything — ground, river, fields, runway,
// rings, ridges — is projected from the same pinhole, so the picture
// holds together when the pilot banks and turns.
//
// Visual pass two: the valley used to read as flat colour slabs — a black
// band at the horizon where nothing was painted, paper triangles for
// mountains, grey ellipses for clouds. This pass gives the dusk depth:
// a warm haze under the horizon, two-tone clouds lit by the low sun,
// snow on the high peaks, strata on the walls, hedgerows, hay bales and
// farmhouses on the patchwork, a river with a sun glint, and a bigger
// aircraft with a soft shadow and wingtip trails.
import { FIELD, PALETTE, VALLEY_HALF } from './config.js';
import { riverXAt } from './course.js';

const FOCAL = 560;
const FAR = 900;

const CLOUDS = [
  { x: 140, y: 90, r: 70 }, { x: 420, y: 60, r: 90 }, { x: 760, y: 110, r: 60 },
  { x: 1020, y: 70, r: 80 }, { x: 1180, y: 150, r: 55 }, { x: 260, y: 170, r: 48 },
  { x: 620, y: 150, r: 55 }, { x: 900, y: 190, r: 44 },
];

function cameraOf(plane) {
  return { s: plane.s - 16, x: plane.x * 0.9, y: plane.y + 7, heading: plane.heading };
}

/** Project a world point into screen space; null when behind the camera. */
function project(cam, px, py, pz) {
  const dz = pz - cam.s;
  if (dz < 2) return null;
  const scale = FOCAL / dz;
  const lateral = (px - cam.x) - dz * Math.sin(cam.heading) * 0.85;
  return {
    x: FIELD.width / 2 + lateral * scale,
    y: FIELD.horizonY + (cam.y - py) * scale,
    scale,
  };
}

function quad(ctx, a, b, c, d, fill) {
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, cam, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.horizonY + 40);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.horizonY + 40);

  // Low sun, warm and hazy.
  const sunX = 1050 - cam.heading * 260;
  const glow = ctx.createRadialGradient(sunX, 128, 8, sunX, 128, 130);
  glow.addColorStop(0, 'rgba(255, 217, 160, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 190, 120, 0.45)');
  glow.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, 0, 280, 280);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, 128, 30, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds, drifting with the wind and the heading. Each one is
  // two ellipses: a pale top and a warm underside lit by the low sun,
  // so they read as cloud and not as grey paper.
  for (const cloud of CLOUDS) {
    const drift = ((time * 6 + cloud.x) % (FIELD.width + 260)) - 130;
    const x = drift - cam.heading * 120;
    ctx.fillStyle = 'rgba(255, 190, 130, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, cloud.y + 7, cloud.r, cloud.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(242, 234, 216, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, cloud.y, cloud.r, cloud.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Warm dusk haze from the horizon to the bottom of the frame, painted
 * before the ridges and the ground: it is the valley floor in the far
 * distance, and it stops the page's dark background showing through as
 * a black band wherever no ground quad reaches.
 */
function drawDistantHaze(ctx) {
  const haze = ctx.createLinearGradient(0, FIELD.horizonY - 8, 0, FIELD.height);
  haze.addColorStop(0, 'rgba(232, 165, 107, 0.9)');
  haze.addColorStop(0.3, 'rgba(168, 118, 74, 0.92)');
  haze.addColorStop(1, 'rgba(74, 86, 56, 0.96)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, FIELD.horizonY - 8, FIELD.width, FIELD.height - FIELD.horizonY + 8);
}

function drawRidge(ctx, cam, ridge, colour, z) {
  const points = [];
  for (const peak of ridge) {
    const p = project(cam, peak.x, peak.h, cam.s + z);
    if (p) points.push(p);
  }
  if (points.length < 2) return;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0].x, FIELD.horizonY + 2);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.lineTo(points[points.length - 1].x, FIELD.horizonY + 2);
  ctx.closePath();
  ctx.fill();
  // Snow on the high peaks: a small pale cap on each tall summit, so
  // the ridge reads as mountains and not as a paper skyline.
  ctx.fillStyle = 'rgba(242, 236, 222, 0.9)';
  for (let i = 0; i < ridge.length; i += 1) {
    if (ridge[i].h < 130) continue;
    const p = points[i];
    if (!p) continue;
    const w = Math.max(4, 11 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - w, p.y + w * 0.9);
    ctx.lineTo(p.x + w, p.y + w * 0.9);
    ctx.closePath();
    ctx.fill();
  }
}

function drawValleyWalls(ctx, cam, course) {
  const step = 46;
  let band = 0;
  for (let z = cam.s + 8; z < cam.s + FAR; z += step) {
    const near = z;
    const far = z + step;
    const wallH = 42 + 24 * Math.sin(z * 0.004);
    // Strata: every other band of rock is a shade darker, so the walls
    // read as layered rock instead of one flat slab.
    const left = band % 2 === 0 ? PALETTE.wallLeft : '#5d594f';
    const right = band % 2 === 0 ? PALETTE.wallRight : '#524e44';
    quad(ctx,
      project(cam, -VALLEY_HALF, 0, near),
      project(cam, -VALLEY_HALF, 0, far),
      project(cam, -VALLEY_HALF - 85, wallH, far),
      project(cam, -VALLEY_HALF - 85, wallH, near),
      left);
    quad(ctx,
      project(cam, VALLEY_HALF, 0, near),
      project(cam, VALLEY_HALF, 0, far),
      project(cam, VALLEY_HALF + 85, wallH * 0.9, far),
      project(cam, VALLEY_HALF + 85, wallH * 0.9, near),
      right);
    band += 1;
  }
  // Pines on the walls, for scale.
  ctx.fillStyle = '#2f4430';
  for (const tree of course.trees) {
    const dz = tree.s - cam.s;
    if (dz < 6 || dz > FAR) continue;
    const base = project(cam, tree.x, 0, tree.s);
    if (!base) continue;
    const h = tree.h * base.scale;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x - h * 0.28, base.y);
    ctx.lineTo(base.x + h * 0.28, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

/** A tiny deterministic hash, so field dressing never changes mid-flight. */
function fieldHash(field) {
  const n = Math.abs(Math.floor(field.s0 * 31 + field.x0 * 17)) % 97;
  return n;
}

function drawGround(ctx, cam, course) {
  const near = cam.s + 2;
  const far = cam.s + FAR;
  quad(ctx,
    project(cam, -190, 0, near),
    project(cam, 190, 0, near),
    project(cam, 190, 0, far),
    project(cam, -190, 0, far),
    PALETTE.ground);

  // Patchwork fields, each with a hedgerow border so the patchwork
  // reads as fenced land and not as flat colour blocks.
  for (const field of course.fields) {
    if (field.s1 < cam.s || field.s0 > cam.s + FAR) continue;
    const a = project(cam, field.x0, 0, field.s0);
    const b = project(cam, field.x1, 0, field.s0);
    const c = project(cam, field.x1, 0, field.s1);
    const d = project(cam, field.x0, 0, field.s1);
    quad(ctx, a, b, c, d, field.colour);
    if (a && b && c && d) {
      ctx.strokeStyle = 'rgba(20, 26, 16, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.stroke();
    }
    // Hay bales on some fields, a farmhouse on a few: the valley is
    // worked land, and the details give the low flight its scale.
    const hash = fieldHash(field);
    if (hash < 34 && a && c) {
      const bx = (a.x + c.x) / 2;
      const by = (a.y + c.y) / 2;
      const r = Math.max(2, 5 * b.scale);
      ctx.fillStyle = '#c8a24a';
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + r * 2.4, by + r * 0.8, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hash >= 90 && a) {
      const hx = a.x + (c.x - a.x) * 0.2;
      const hy = a.y + (c.y - a.y) * 0.2;
      const w = Math.max(4, 10 * b.scale);
      ctx.fillStyle = '#3a3230';
      ctx.fillRect(hx - w / 2, hy - w * 0.7, w, w * 0.7);
      ctx.fillStyle = '#b3542e';
      ctx.beginPath();
      ctx.moveTo(hx - w * 0.7, hy - w * 0.7);
      ctx.lineTo(hx, hy - w * 1.3);
      ctx.lineTo(hx + w * 0.7, hy - w * 0.7);
      ctx.closePath();
      ctx.fill();
    }
  }

  // The river, a blue S-bend down the floor, with a warm sun glint
  // along its sunward bank. Segments right under the camera are
  // skipped: at that range one quad would fill the screen.
  const seg = 30;
  for (let s = Math.max(0, Math.floor(cam.s / seg) * seg); s < cam.s + FAR; s += seg) {
    if (s - cam.s < 26) continue;
    const rx = riverXAt(s);
    const rx2 = riverXAt(s + seg);
    quad(ctx,
      project(cam, rx - 7, 0.2, s),
      project(cam, rx + 7, 0.2, s),
      project(cam, rx2 + 7, 0.2, s + seg),
      project(cam, rx2 - 7, 0.2, s + seg),
      PALETTE.river);
    quad(ctx,
      project(cam, rx + 2, 0.3, s),
      project(cam, rx + 5, 0.3, s),
      project(cam, rx2 + 5, 0.3, s + seg),
      project(cam, rx2 + 2, 0.3, s + seg),
      'rgba(255, 214, 150, 0.45)');
  }

  // The lake, wide and still, with a pale centre and a glint of sun.
  const lake = course.lake;
  const lp = project(cam, lake.x, 0.3, lake.s);
  if (lp && lake.s - cam.s > 4) {
    const rw = lake.r * lp.scale;
    const grad = ctx.createRadialGradient(lp.x, lp.y, 2, lp.x, lp.y, rw);
    grad.addColorStop(0, '#7fb4d4');
    grad.addColorStop(1, PALETTE.lake);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(lp.x, lp.y, rw, rw * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lp.x - rw * 0.6, lp.y);
    ctx.lineTo(lp.x + rw * 0.6, lp.y);
    ctx.stroke();
  }

  // Runways: grey strips with a dashed centreline and threshold bars.
  for (const strip of [course.startRunway, course.farRunway]) {
    if (strip.s1 < cam.s || strip.s0 > cam.s + FAR) continue;
    quad(ctx,
      project(cam, strip.x - 9, 0.4, strip.s0),
      project(cam, strip.x + 9, 0.4, strip.s0),
      project(cam, strip.x + 9, 0.4, strip.s1),
      project(cam, strip.x - 9, 0.4, strip.s1),
      PALETTE.runway);
    for (let s = strip.s0 + 14; s < strip.s1 - 8; s += 26) {
      if (s - cam.s < 10) continue;
      quad(ctx,
        project(cam, -1.2, 0.5, s),
        project(cam, 1.2, 0.5, s),
        project(cam, 1.2, 0.5, s + 12),
        project(cam, -1.2, 0.5, s + 12),
        PALETTE.runwayMark);
    }
  }
}

function drawRings(ctx, cam, course, nextRing, time, hideLabels) {
  // Far rings first so near ones paint over them.
  const visible = course.rings
    .map((ring, i) => ({ ring, i }))
    .filter(({ ring }) => ring.s - cam.s > 4 && ring.s - cam.s < FAR)
    .sort((a, b) => b.ring.s - a.ring.s);
  for (const { ring, i } of visible) {
    const c = project(cam, ring.x, ring.y, ring.s);
    if (!c) continue;
    const rx = ring.r * c.scale;
    if (rx < 2) continue;
    const isNext = i === nextRing;
    const passed = ring.passed;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 5) : 0.55;
    const colour = passed ? PALETTE.ringPassed : isNext ? PALETTE.ringNext : PALETTE.ring;
    ctx.save();
    // A soft outer glow first, so the gold reads as lit and not flat.
    ctx.globalAlpha = passed ? 0.1 : pulse * 0.16;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(4, rx * 0.24);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, rx * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = passed ? 0.35 : pulse;
    ctx.lineWidth = Math.max(2.5, rx * 0.1);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, rx * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = passed ? 0.2 : pulse * 0.28;
    ctx.fillStyle = '#1a2030';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx * 0.88, rx * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (isNext && rx > 22 && !hideLabels) {
      const dist = Math.max(0, Math.round(ring.s - (cam.s + 16)));
      ctx.font = `600 ${Math.max(13, rx * 0.16)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(16, 20, 30, 0.85)';
      ctx.strokeText(`${dist} m`, c.x, c.y - rx - 8);
      ctx.fillStyle = PALETTE.ringNext;
      ctx.fillText(`${dist} m`, c.x, c.y - rx - 8);
    }
  }
}

function drawPlaneShadow(ctx, cam, plane) {
  if (plane.y < 0.5) return;
  const p = project(cam, plane.x, 0.2, plane.s + 8);
  if (!p) return;
  const w = Math.max(6, 46 * p.scale * (1 - Math.min(0.7, plane.y / 220)));
  ctx.fillStyle = `rgba(10, 12, 18, ${0.3 * (1 - Math.min(0.7, plane.y / 220))})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The aircraft herself, seen from behind and slightly above. */
export function drawPlane(ctx, plane, time) {
  const cx = FIELD.width / 2 + plane.bank * 46;
  const cy = 478 - plane.pitch * 26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.5);
  // A touch bigger in frame than before: she is the thing the eye
  // lands on, and at contact-sheet size she was getting lost.
  ctx.scale(1.12, 1.12);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.planeDark;
  ctx.lineWidth = 2.5;

  // A soft shadow under her, and faint wingtip trails behind her, so
  // she reads as flying through air and not pasted on the sky.
  ctx.fillStyle = 'rgba(10, 12, 18, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 46, 64, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-90, 12);
  ctx.lineTo(-102, 46);
  ctx.moveTo(90, 12);
  ctx.lineTo(102, 46);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.planeDark;
  ctx.lineWidth = 2.5;

  // Main wings, swept back a touch.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-96, 2);
  ctx.lineTo(-14, -8);
  ctx.lineTo(14, -8);
  ctx.lineTo(96, 2);
  ctx.lineTo(88, 12);
  ctx.lineTo(-88, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Orange wingtip bands.
  ctx.fillStyle = PALETTE.planeOrange;
  ctx.beginPath();
  ctx.moveTo(-96, 2); ctx.lineTo(-78, -1); ctx.lineTo(-76, 9); ctx.lineTo(-88, 12);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(96, 2); ctx.lineTo(78, -1); ctx.lineTo(76, 9); ctx.lineTo(88, 12);
  ctx.closePath(); ctx.fill();

  // Fuselage, nose up the screen, tail down.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.quadraticCurveTo(13, -40, 14, -6);
  ctx.quadraticCurveTo(14, 26, 8, 34);
  ctx.lineTo(-8, 34);
  ctx.quadraticCurveTo(-14, 26, -14, -6);
  ctx.quadraticCurveTo(-13, -40, 0, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Orange cheatline down the fuselage.
  ctx.fillStyle = PALETTE.planeOrange;
  ctx.fillRect(-14, -2, 28, 7);
  // Cockpit hump.
  ctx.fillStyle = '#31435c';
  ctx.beginPath();
  ctx.ellipse(0, -26, 8, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tailplane and fin.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-34, 26); ctx.lineTo(34, 26); ctx.lineTo(26, 34); ctx.lineTo(-26, 34);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 22); ctx.lineTo(0, -2); ctx.lineTo(9, 24); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Spinning prop, a blurred disc at the nose.
  ctx.fillStyle = `rgba(35, 32, 42, ${0.22 + 0.1 * Math.sin(time * 31)})`;
  ctx.beginPath();
  ctx.ellipse(0, -56, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Navigation lights.
  ctx.fillStyle = '#ff5d4d';
  ctx.beginPath(); ctx.arc(-96, 7, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7fd08a';
  ctx.beginPath(); ctx.arc(96, 7, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSpeedStreaks(ctx, speed, time) {
  if (speed < 38) return;
  const strength = Math.min(0.5, (speed - 38) / 60);
  ctx.strokeStyle = `rgba(242, 234, 216, ${strength})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const seed = (i * 137 + Math.floor(time * 24)) % 97;
    const x = (seed * 13) % FIELD.width;
    const y = 330 + ((seed * 29) % 340);
    const len = 26 + (seed % 30);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
}

/**
 * Paint one frame of the flying world (no HUD, no screens).
 * opts.hidePlane / opts.hideRingLabels are for the title frame, where
 * the demo flight is only a backdrop: the plane would hide behind the
 * mission cards and the next ring's distance label would leak through
 * them, as it did in the first screenshots.
 */
export function drawWorld(ctx, course, flight, time, opts = {}) {
  const plane = flight.state.plane;
  const cam = cameraOf(plane);
  drawSky(ctx, cam, time);
  drawDistantHaze(ctx);
  drawRidge(ctx, cam, course.ridgeFar, PALETTE.mountainFar, 880);
  drawRidge(ctx, cam, course.ridgeNear, PALETTE.mountainNear, 640);
  drawValleyWalls(ctx, cam, course);
  drawGround(ctx, cam, course);
  drawRings(ctx, cam, course, flight.state.nextRing, time, opts.hideRingLabels);
  if (!opts.hidePlane) {
    drawPlaneShadow(ctx, cam, plane);
    drawPlane(ctx, plane, time);
  }
  drawSpeedStreaks(ctx, plane.speed, time);
}
