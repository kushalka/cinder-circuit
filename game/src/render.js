// Drawing only: the race state in, pixels out. The 1280x720 playfield is scaled to fit the window
// and centred in the backdrop. The circuit is one stroked spline (a cream curb, a red dashed curb
// over it, then asphalt and a dashed centre line), the cars are small vector shapes so each one
// reads at a glance, and the HUD is a few translucent panels that stay clear of the road.

import { FIELD, FONT, PALETTE, RACE } from './config.js';
import { TRACK_PATH } from './track.js';
import { formatTime, placeOf, speedOf } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

const HALF = TRACK_PATH.half;

function pathFromTrack(track) {
  const path = new Path2D();
  const points = track.points;
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) path.lineTo(points[i][0], points[i][1]);
  path.closePath();
  return path;
}

function roundedPanel(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function checkerAt(context, x, y, angle, size, columns, rows) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  const width = size * columns;
  const height = size * rows;
  context.fillStyle = '#ecebe6';
  context.fillRect(-width / 2, -height / 2, width, height);
  context.fillStyle = '#11131b';
  for (let col = 0; col < columns; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      if ((col + row) % 2 === 0) continue;
      context.fillRect(-width / 2 + col * size, -height / 2 + row * size, size, size);
    }
  }
  context.restore();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const trackPath = pathFromTrack(TRACK_PATH);
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight = '600') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = '600') {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#0b1020');
    sky.addColorStop(0.55, PALETTE.grass);
    sky.addColorStop(1, '#070910');
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Mown stripes on the infield and the run-off, faint enough to stay behind the road.
    context.fillStyle = PALETTE.grassStripe;
    for (let x = -200; x < FIELD.width + 200; x += 120) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + 54, 0);
      context.lineTo(x + 200, FIELD.height);
      context.lineTo(x + 146, FIELD.height);
      context.closePath();
      context.fill();
    }

    // Floodlight pools: three soft ellipses that give the night a stadium feel.
    for (const light of [[250, 180], [960, 210], [640, 610]]) {
      const glow = context.createRadialGradient(light[0], light[1], 10, light[0], light[1], 260);
      glow.addColorStop(0, 'rgba(150,205,255,0.13)');
      glow.addColorStop(1, 'rgba(150,205,255,0)');
      context.fillStyle = glow;
      context.fillRect(light[0] - 260, light[1] - 260, 520, 520);
    }

    // The circuit's name, painted faintly on the infield so the shape has a home.
    context.save();
    context.translate(642, 372);
    context.rotate(-0.1);
    context.font = font(92, '800');
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = 'rgba(95,227,255,0.055)';
    context.fillText('CINDER', 0, 0);
    context.font = font(34, '700');
    context.fillStyle = 'rgba(255,179,71,0.055)';
    context.fillText('CIRCUIT', 0, 66);
    context.restore();

    // A small grandstand under the start straight: roof, and a crowd of painted dots.
    context.fillStyle = '#111a2b';
    context.fillRect(420, 664, 360, 38);
    context.fillStyle = '#1a2740';
    context.fillRect(420, 664, 360, 7);
    const crowd = ['#ffd24a', '#ff6b4a', '#7cf07c', '#5fe3ff', '#f2e7d5', '#b18cff'];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 34; col += 1) {
        context.fillStyle = crowd[(row * 7 + col * 3) % crowd.length];
        context.globalAlpha = 0.55;
        context.fillRect(430 + col * 10.2, 674 + row * 8, 3.4, 3.4);
      }
    }
    context.globalAlpha = 1;
  }

  function drawTrack(state) {
    context.lineJoin = 'round';
    context.lineCap = 'round';

    // A soft shadow and a faint cyan rim separate the circuit from the grass.
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = HALF * 2 + 26;
    context.stroke(trackPath);
    context.strokeStyle = 'rgba(95,227,255,0.08)';
    context.lineWidth = HALF * 2 + 14;
    context.stroke(trackPath);

    // Curbs: a cream band with a red dashed band laid over it, so the edge alternates all the way.
    context.strokeStyle = PALETTE.curbCream;
    context.lineWidth = HALF * 2 + 10;
    context.stroke(trackPath);
    context.strokeStyle = PALETTE.curbRed;
    context.setLineDash([22, 22]);
    context.lineWidth = HALF * 2 + 10;
    context.stroke(trackPath);
    context.setLineDash([]);

    // Asphalt, with a lighter lip and a darker racing groove.
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = HALF * 2;
    context.stroke(trackPath);
    context.strokeStyle = 'rgba(255,255,255,0.05)';
    context.lineWidth = HALF * 2 - 8;
    context.stroke(trackPath);
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 18;
    context.stroke(trackPath);

    // Centre dashes.
    context.strokeStyle = PALETTE.dash;
    context.setLineDash([11, 19]);
    context.lineWidth = 2;
    context.stroke(trackPath);
    context.setLineDash([]);

    drawStartLine(state);
    drawRoadsideDetails(state);
  }

  function drawStartLine() {
    const i = TRACK_PATH.startIndex;
    const point = TRACK_PATH.points[i];
    const tangent = TRACK_PATH.tangents[i];
    const normal = TRACK_PATH.normals[i];
    const angle = Math.atan2(tangent[1], tangent[0]);

    checkerAt(context, point[0], point[1], angle, 8, 8, 2);

    // "FINISH" painted on the asphalt on the approach, so the line reads from the air.
    context.save();
    context.translate(point[0] - tangent[0] * 52, point[1] - tangent[1] * 52);
    context.rotate(angle);
    context.font = font(19, '800');
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = 'rgba(240,244,252,0.78)';
    context.fillText('F I N I S H', 0, 0);
    context.restore();

    // A slim gantry over the line: two posts and a checkered beam.
    const gx1 = point[0] + normal[0] * (HALF + 12);
    const gy1 = point[1] + normal[1] * (HALF + 12);
    const gx2 = point[0] - normal[0] * (HALF + 12);
    const gy2 = point[1] - normal[1] * (HALF + 12);
    context.strokeStyle = 'rgba(215,225,240,0.85)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(gx1, gy1);
    context.lineTo(gx2, gy2);
    context.stroke();
    checkerAt(context, point[0], point[1], angle, 4, Math.floor((HALF * 2 + 24) / 4), 1);
    context.fillStyle = '#d9e2f2';
    for (const end of [[gx1, gy1], [gx2, gy2]]) {
      context.beginPath();
      context.arc(end[0], end[1], 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawRoadsideDetails() {
    const track = TRACK_PATH;
    // Tire stacks and boards placed by sample index; they move with the circuit, never the camera.
    for (const index of [70, 250, 430, 620, 790]) {
      const p = track.points[index];
      const n = track.normals[index];
      for (let stack = 0; stack < 2; stack += 1) {
        const x = p[0] + n[0] * (HALF + 46 + stack * 26);
        const y = p[1] + n[1] * (HALF + 46 + stack * 26);
        context.fillStyle = stack === 0 ? '#171c28' : '#1e2534';
        context.beginPath();
        context.arc(x, y, 7, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.10)';
        context.beginPath();
        context.arc(x - 1.5, y - 1.5, 2.2, 0, Math.PI * 2);
        context.fill();
      }
    }
    for (const board of [[150, 'NOVA'], [540, 'TURBO'], [860, 'KITE']]) {
      const p = track.points[board[0]];
      const t = track.tangents[board[0]];
      const angle = Math.atan2(t[1], t[0]);
      const n = track.normals[board[0]];
      const x = p[0] - n[0] * (HALF + 58);
      const y = p[1] - n[1] * (HALF + 58);
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.fillStyle = 'rgba(12,16,26,0.9)';
      context.fillRect(-30, -9, 60, 18);
      context.strokeStyle = 'rgba(95,227,255,0.35)';
      context.lineWidth = 1;
      context.strokeRect(-30, -9, 60, 18);
      context.font = font(10, '800');
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = '#9fe9ff';
      context.fillText(board[1], 0, 1);
      context.restore();
    }
  }

  function drawCar(car) {
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle);
    context.scale(1.45, 1.45);

    // Speed streaks behind a car that is really moving: the frame's own way of showing pace.
    const pace = Math.hypot(car.vx, car.vy);
    if (pace > 130) {
      const tail = Math.min(24, pace * 0.06);
      context.strokeStyle = `rgba(210,236,255,${0.10 + Math.min(0.22, pace / 1600)})`;
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(-14, -4.4);
      context.lineTo(-14 - tail, -4.4);
      context.moveTo(-14, 4.4);
      context.lineTo(-14 - tail * 0.7, 4.4);
      context.stroke();
    }

    // Shadow and a soft glow under the player's car so it is easy to follow.
    if (car.isPlayer) {
      context.fillStyle = 'rgba(95,227,255,0.22)';
      context.beginPath();
      context.arc(0, 0, 19, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(95,227,255,0.75)';
      context.lineWidth = 1.1;
      context.beginPath();
      context.arc(0, 0, 13.5, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(1.5, 3, 15, 8, 0, 0, Math.PI * 2);
    context.fill();

    // Wheels.
    context.fillStyle = '#0b0d14';
    const wheelX = car.type === 0 ? 10 : 9;
    for (const side of [-1, 1]) {
      context.fillRect(wheelX - 3.4, side * 7 - 2.4, 7, 4.8);
      context.fillRect(-wheelX - 2.6, side * 7 - 2.6, 6, 5.2);
    }

    // Body: open-wheel cars get a nose and wings, GT cars a rounded shell and a spoiler.
    if (car.type === 0) {
      context.fillStyle = car.paint;
      context.beginPath();
      context.moveTo(15, 0);
      context.lineTo(4, -4.2);
      context.lineTo(-10, -3.4);
      context.lineTo(-11, 3.4);
      context.lineTo(4, 4.2);
      context.closePath();
      context.fill();
      context.fillStyle = car.trim;
      context.fillRect(-7, -1.6, 15, 3.2);
      context.fillStyle = '#0d111c';
      context.fillRect(-2, -3.4, 7, 6.8);
      context.fillStyle = car.paint;
      context.fillRect(11, -6.5, 2.6, 13);
      context.fillRect(-12.5, -6, 2.2, 12);
    } else {
      context.fillStyle = car.paint;
      context.beginPath();
      context.moveTo(13, -6.6);
      context.lineTo(15, 0);
      context.lineTo(13, 6.6);
      context.lineTo(-10, 7);
      context.lineTo(-13, 3);
      context.lineTo(-13, -3);
      context.lineTo(-10, -7);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(10,13,22,0.75)';
      context.beginPath();
      context.moveTo(2, -5);
      context.lineTo(9, -2.5);
      context.lineTo(9, 2.5);
      context.lineTo(2, 5);
      context.closePath();
      context.fill();
      context.fillStyle = car.trim;
      context.fillRect(-8, -1.4, 12, 2.8);
      context.fillStyle = 'rgba(255,255,255,0.55)';
      context.fillRect(-13, -8.4, 2, 16.8);
    }

    // Brake-light glow while a car is slowing hard.
    if (Math.hypot(car.vx, car.vy) > 40 && car.contact > 0) {
      context.fillStyle = 'rgba(255,120,90,0.55)';
      context.fillRect(-12, -5, 2, 10);
    }
    context.restore();
  }

  function drawEffects(state) {
    for (const skid of state.skids) {
      context.save();
      context.translate(skid.x, skid.y);
      context.rotate(skid.angle);
      context.fillStyle = `rgba(7,8,13,${0.32 * skid.life})`;
      context.fillRect(-7, -5.5, 14, 2.2);
      context.fillRect(-7, 3.3, 14, 2.2);
      context.restore();
    }
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.max) * 0.8;
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function panel(x, y, width, height) {
    roundedPanel(context, x, y, width, height, 10);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
  }

  function drawHud(state) {
    const player = state.player;
    context.textBaseline = 'alphabetic';
    context.textAlign = 'left';

    // Position, top left.
    panel(22, 20, 150, 74);
    text('POSITION', 36, 42, 12, PALETTE.muted, 'left', '700');
    text(`${placeOf(state)}`, 34, 82, 38, PALETTE.text, 'left', '800');
    text(`/${RACE.rivals + 1}`, 82, 82, 20, PALETTE.muted, 'left', '700');

    // Lap counter, top centre: the number the brief asks to see.
    panel(FIELD.width / 2 - 118, 20, 236, 74);
    text('LAP', FIELD.width / 2 - 102, 43, 12, PALETTE.muted, 'left', '700');
    text(`${Math.min(RACE.laps, Math.max(1, player.laps))}`, FIELD.width / 2 - 104, 84, 40, PALETTE.text, 'left', '800');
    text(`/ ${RACE.laps}`, FIELD.width / 2 - 66, 84, 22, PALETTE.muted, 'left', '700');
    const lapTime = state.finished ? player.lastLap : state.time - player.lapStart;
    text(formatTime(lapTime), FIELD.width / 2 + 102, 84, 20, PALETTE.amber, 'right', '700');
    text('LAP TIME', FIELD.width / 2 + 102, 43, 12, PALETTE.muted, 'right', '700');

    // Speed, top right.
    panel(FIELD.width - 232, 20, 210, 74);
    text('SPEED', FIELD.width - 216, 42, 12, PALETTE.muted, 'left', '700');
    text(`${speedOf(player)}`, FIELD.width - 216, 86, 42, PALETTE.text, 'left', '800');
    text('km/h', FIELD.width - 138, 84, 16, PALETTE.muted, 'left', '700');

    // Best and last lap, bottom left.
    panel(22, FIELD.height - 74, 292, 54);
    text('BEST', 36, FIELD.height - 46, 11, PALETTE.muted, 'left', '700');
    text(formatTime(player.bestLap), 36, FIELD.height - 26, 17, PALETTE.text, 'left', '700');
    text('LAST', 170, FIELD.height - 46, 11, PALETTE.muted, 'left', '700');
    text(formatTime(player.lastLap), 170, FIELD.height - 26, 17, PALETTE.text, 'left', '700');

    // Controls, bottom right, quiet.
    panel(FIELD.width - 312, FIELD.height - 74, 290, 54);
    text('W / ↑  THROTTLE', FIELD.width - 298, FIELD.height - 44, 11, PALETTE.muted, 'left', '700');
    text('S / ↓  BRAKE', FIELD.width - 298, FIELD.height - 26, 11, PALETTE.muted, 'left', '700');
    text('A D  ← →  STEER', FIELD.width - 160, FIELD.height - 35, 11, PALETTE.muted, 'left', '700');
  }

  function drawCountdown(state) {
    if (state.countdown <= 0) return;
    const shown = Math.ceil(state.countdown - 0.2);
    context.fillStyle = 'rgba(6,8,15,0.35)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Five start lights across the top of the frame.
    const lit = Math.max(0, Math.min(5, 5 - Math.floor(state.countdown)));
    for (let i = 0; i < 5; i += 1) {
      const x = FIELD.width / 2 - 96 + i * 48;
      context.fillStyle = i < lit ? PALETTE.red : 'rgba(255,255,255,0.12)';
      context.beginPath();
      context.arc(x, 178, 13, 0, Math.PI * 2);
      context.fill();
    }
    text('GET READY', FIELD.width / 2, 236, 18, PALETTE.muted, 'center', '700');
    text(`${Math.max(1, shown)}`, FIELD.width / 2, 420, 190, PALETTE.text, 'center', '800');
    text('CINDER CIRCUIT', FIELD.width / 2, 486, 26, PALETTE.amber, 'center', '800');
    text('three laps · six cars · gate open', FIELD.width / 2, 522, 15, PALETTE.muted, 'center', '600');
  }

  function drawTitle(state) {
    context.fillStyle = 'rgba(5,7,13,0.68)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('CINDER', FIELD.width / 2, 236, 108, PALETTE.text, 'center', '800');
    text('CIRCUIT', FIELD.width / 2, 322, 108, PALETTE.amber, 'center', '800');
    text('NIGHT SPRINT', FIELD.width / 2, 364, 22, PALETTE.cyan, 'center', '700');
    panel(FIELD.width / 2 - 220, 404, 440, 116);
    text('3 LAPS · 6 CARS', FIELD.width / 2, 446, 18, PALETTE.text, 'center', '700');
    text('W / ↑ throttle    S / ↓ brake    A D / ← → steer', FIELD.width / 2, 478, 14, PALETTE.muted, 'center', '600');
    text('PRESS SPACE OR CLICK TO RACE', FIELD.width / 2, 512, 15, PALETTE.amber, 'center', '800');
  }

  function drawFinish(state) {
    context.fillStyle = 'rgba(5,7,13,0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    checkerAt(context, FIELD.width / 2, 132, 0, 14, 14, 2);
    text('FINISH', FIELD.width / 2, 262, 84, PALETTE.text, 'center', '800');
    panel(FIELD.width / 2 - 240, 300, 480, 214);
    const place = placeOf(state);
    text('YOU FINISHED', FIELD.width / 2, 338, 13, PALETTE.muted, 'center', '700');
    text(`P${place}`, FIELD.width / 2, 402, 62, place <= 3 ? PALETTE.amber : PALETTE.text, 'center', '800');
    text(`TOTAL ${formatTime(state.time)}`, FIELD.width / 2 - 150, 446, 16, PALETTE.text, 'left', '700');
    text(`BEST ${formatTime(state.player.bestLap)}`, FIELD.width / 2 + 150, 446, 16, PALETTE.text, 'right', '700');
    text(`LAP ${RACE.laps}/${RACE.laps} · ${RACE.rivals + 1} CARS`, FIELD.width / 2, 478, 14, PALETTE.muted, 'center', '600');
    text('PRESS R TO RACE AGAIN', FIELD.width / 2, 508, 14, PALETTE.amber, 'center', '800');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(5,7,13,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 190, 300, 380, 120);
    text('PAUSED', FIELD.width / 2, 350, 40, PALETTE.text, 'center', '800');
    text('PRESS P TO RETURN', FIELD.width / 2, 390, 14, PALETTE.amber, 'center', '800');
  }

  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.night;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.time * 71) * state.shake : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 53) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    drawBackground(state);
    drawTrack(state);
    drawEffects(state);
    for (const car of state.cars) drawCar(car);
    if (screen === SCREEN_PLAY) {
      drawHud(state);
      drawCountdown(state);
    } else if (screen === SCREEN_TITLE) {
      drawTitle(state);
    } else if (screen === SCREEN_FINISH) {
      drawHud(state);
      drawFinish(state);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      drawPaused();
    }

    // A one-frame amber flash when the player starts a new lap, and a red edge pulse on contact.
    if (state.lapFlash > 0) {
      context.fillStyle = `rgba(255,179,71,${Math.min(0.15, state.lapFlash * 0.08)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.shake > 1) {
      context.strokeStyle = 'rgba(255,90,110,0.25)';
      context.lineWidth = 10;
      context.strokeRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
