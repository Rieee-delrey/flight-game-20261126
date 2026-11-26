// The world on screen: a dusk chase view over the valley. The camera
// rides behind the plane and everything — ground, river, fields, runway,
// rings, ridges — is projected from the same pinhole, so the picture
// holds together when the pilot banks and turns.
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

  // Slow clouds, drifting with the wind and the heading.
  ctx.fillStyle = 'rgba(242, 234, 216, 0.5)';
  for (const cloud of CLOUDS) {
    const drift = ((time * 6 + cloud.x) % (FIELD.width + 260)) - 130;
    const x = drift - cam.heading * 120;
    ctx.beginPath();
    ctx.ellipse(x, cloud.y, cloud.r, cloud.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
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
}

function drawValleyWalls(ctx, cam, course) {
  const step = 46;
  for (let z = cam.s + 8; z < cam.s + FAR; z += step) {
    const near = z;
    const far = z + step;
    const wallH = 42 + 24 * Math.sin(z * 0.004);
    quad(ctx,
      project(cam, -VALLEY_HALF, 0, near),
      project(cam, -VALLEY_HALF, 0, far),
      project(cam, -VALLEY_HALF - 85, wallH, far),
      project(cam, -VALLEY_HALF - 85, wallH, near),
      PALETTE.wallLeft);
    quad(ctx,
      project(cam, VALLEY_HALF, 0, near),
      project(cam, VALLEY_HALF, 0, far),
      project(cam, VALLEY_HALF + 85, wallH * 0.9, far),
      project(cam, VALLEY_HALF + 85, wallH * 0.9, near),
      PALETTE.wallRight);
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

function drawGround(ctx, cam, course) {
  const near = cam.s + 2;
  const far = cam.s + FAR;
  quad(ctx,
    project(cam, -190, 0, near),
    project(cam, 190, 0, near),
    project(cam, 190, 0, far),
    project(cam, -190, 0, far),
    PALETTE.ground);

  // Patchwork fields.
  for (const field of course.fields) {
    if (field.s1 < cam.s || field.s0 > cam.s + FAR) continue;
    quad(ctx,
      project(cam, field.x0, 0, field.s0),
      project(cam, field.x1, 0, field.s0),
      project(cam, field.x1, 0, field.s1),
      project(cam, field.x0, 0, field.s1),
      field.colour);
  }

  // The river, a blue S-bend down the floor. Segments right under the
  // camera are skipped: at that range one quad would fill the screen.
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
  }

  // The lake, wide and still.
  const lake = course.lake;
  const lp = project(cam, lake.x, 0.3, lake.s);
  if (lp && lake.s - cam.s > 4) {
    ctx.fillStyle = PALETTE.lake;
    ctx.beginPath();
    ctx.ellipse(lp.x, lp.y, lake.r * lp.scale, lake.r * lp.scale * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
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

function drawRings(ctx, cam, course, nextRing, time) {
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
    ctx.save();
    ctx.globalAlpha = passed ? 0.35 : pulse;
    ctx.strokeStyle = passed ? PALETTE.ringPassed : isNext ? PALETTE.ringNext : PALETTE.ring;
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
    if (isNext && rx > 22) {
      const dist = Math.max(0, Math.round(ring.s - (cam.s + 16)));
      ctx.fillStyle = PALETTE.ringNext;
      ctx.font = `600 ${Math.max(13, rx * 0.16)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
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
  ctx.lineJoin = 'round';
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

/** Paint one frame of the flying world (no HUD, no screens). */
export function drawWorld(ctx, course, flight, time) {
  const plane = flight.state.plane;
  const cam = cameraOf(plane);
  drawSky(ctx, cam, time);
  drawRidge(ctx, cam, course.ridgeFar, PALETTE.mountainFar, 880);
  drawRidge(ctx, cam, course.ridgeNear, PALETTE.mountainNear, 640);
  drawValleyWalls(ctx, cam, course);
  drawGround(ctx, cam, course);
  drawRings(ctx, cam, course, flight.state.nextRing, time);
  drawPlaneShadow(ctx, cam, plane);
  drawPlane(ctx, plane, time);
  drawSpeedStreaks(ctx, plane.speed, time);
}
