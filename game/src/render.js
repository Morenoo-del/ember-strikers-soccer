// Rendering for Ember Strikers: the pitch, the stands and crowd, the players,
// the ball and the scoreboard. Everything is drawn on one canvas, no images.

import { PITCH, TEAMS, CROWD, BALL, PLAYER, goalmouth } from './config.js';

const GRASS_A = '#2f9e44';
const GRASS_B = '#2b8f3e';
const LINE = 'rgba(255,255,255,0.92)';

export function makeCrowd(rng) {
  // Seeded seats so the crowd is the same every load: rows above and below.
  const seats = [];
  const width = PITCH.width - PITCH.margin * 2;
  for (let row = 0; row < CROWD.rowsTop; row++) {
    for (let x = PITCH.margin + 8; x < PITCH.width - PITCH.margin - 8; x += CROWD.seatGap) {
      seats.push({ x, y: 12 + row * 13, colour: CROWD.colours[Math.floor(rng() * CROWD.colours.length)], phase: rng() * Math.PI * 2 });
    }
  }
  for (let row = 0; row < CROWD.rowsBottom; row++) {
    for (let x = PITCH.margin + 8; x < PITCH.width - PITCH.margin - 8; x += CROWD.seatGap) {
      seats.push({ x, y: PITCH.height - 12 - row * 13, colour: CROWD.colours[Math.floor(rng() * CROWD.colours.length)], phase: rng() * Math.PI * 2 });
    }
  }
  return seats;
}

export function drawPitch(ctx) {
  const m = PITCH.margin;
  const w = PITCH.width - m * 2;
  const h = PITCH.height - m * 2;

  // Mown stripes across the grass.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
    ctx.fillRect(m + (w / 10) * i, m, w / 10 + 1, h);
  }

  // Touchlines, halfway line and centre circle.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(m, m, w, h);
  ctx.beginPath();
  ctx.moveTo(PITCH.width / 2, m);
  ctx.lineTo(PITCH.width / 2, PITCH.height - m);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  drawBoxes(ctx, m, w, h);
  drawCornerArcs(ctx, m, w, h);
  drawGoals(ctx);
}

function drawBoxes(ctx, m, w, h) {
  const cy = PITCH.height / 2;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? m : PITCH.width - m;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 128), cy - 110, 128, 220);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), cy - 62, 52, 124);
    // Penalty spot.
    ctx.fillStyle = LINE;
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, cy, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }
}

function drawCornerArcs(ctx, m, w, h) {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  const corners = [
    [m, m, 0], [PITCH.width - m, m, Math.PI / 2],
    [m, PITCH.height - m, -Math.PI / 2], [PITCH.width - m, PITCH.height - m, Math.PI],
  ];
  for (const [x, y, a] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 14, a, a + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const m = PITCH.margin;
  const cy = PITCH.height / 2;
  for (const side of ['home', 'away']) {
    const g = goalmouth(side);
    const x0 = side === 'home' ? m - PITCH.goalDepth : m + (PITCH.width - m * 2);
    // Net box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, g.x), g.y0, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(x0, g.x), g.y0, PITCH.goalDepth, PITCH.goalWidth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = g.y0 + 12; y < g.y1; y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, g.x), y);
      ctx.lineTo(Math.min(x0, g.x) + PITCH.goalDepth, y);
      ctx.stroke();
    }
    for (let x = Math.min(x0, g.x) + 12; x < Math.min(x0, g.x) + PITCH.goalDepth; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, g.y0);
      ctx.lineTo(x, g.y1);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(g.x - 3, g.y0 - 4, 6, 8);
    ctx.fillRect(g.x - 3, g.y1 - 4, 6, 8);
  }
}

export function drawCrowd(ctx, seats, excitement, nowMs) {
  // Excitement 0..1 lifts the crowd: after a goal they jump.
  for (const s of seats) {
    const jump = excitement * Math.abs(Math.sin(nowMs / 240 + s.phase)) * 7;
    ctx.fillStyle = s.colour;
    ctx.beginPath();
    ctx.arc(s.x, s.y - jump, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayers(ctx, players, controlled, ball) {
  for (const p of players) {
    const team = TEAMS[p.team];
    const isControlled = p === controlled;
    const hasBall = ball.owner === p;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER.radius * 0.75, PLAYER.radius * 0.9, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kit: shirt circle, trim ring, number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);

    // Facing tick: a small nose showing which way the player runs.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius + 5), p.y + Math.sin(p.facing) * (PLAYER.radius + 5));
    ctx.stroke();

    // Stamina bar under the controlled player.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      const w = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 9, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#ffd23f' : '#ff5c5c';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 9, (w * p.stamina) / 100, 5);
    }

    if (hasBall) {
      // A soft ring marks the dribbler.
      ctx.strokeStyle = 'rgba(255,210,63,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

export function drawBall(ctx, ball) {
  // Trail ghosts, then the ball itself, lifted by its height above the grass.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.12})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL.radius * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius * 0.8, BALL.radius * 0.9, BALL.radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 5.5, by - 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 5.5, by - 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 4, by + 5.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 4, by + 5.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScoreboard(ctx, score, clockSeconds, phase) {
  // Top-centre board: EMB 2 — 1 AZU, clock, match phase. The four items get
  // their own fixed slots so the clock can never run into the score.
  const w = 400;
  const h = 44;
  const x = (PITCH.width - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,20,12,0.82)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('EMB', x + 52, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${score.home}  —  ${score.away}`, x + 160, y + h / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('AZU', x + 352, y + h / 2);

  // Clock in its own slot between the score and AZU.
  const mm = String(Math.floor(clockSeconds / 60)).padStart(2, '0');
  const ss = String(Math.floor(clockSeconds % 60)).padStart(2, '0');
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 17px system-ui, monospace';
  ctx.fillText(`${mm}:${ss}`, x + 268, y + h / 2);

  // Phase label under the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(phase, x + w / 2, y + h + 12);
}

export function drawBanner(ctx, title, sub, colour) {
  const w = 520;
  const h = 92;
  const x = (PITCH.width - w) / 2;
  const y = PITCH.height / 2 - h / 2 - 30;
  ctx.fillStyle = 'rgba(10,20,12,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = colour || '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour || '#ffd23f';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, PITCH.width / 2, y + 36);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(sub, PITCH.width / 2, y + 70);
  }
}

export function drawHintBar(ctx) {
  // Bottom hint strip, drawn over the lower stand so controls are always visible.
  ctx.fillStyle = 'rgba(10,20,12,0.7)';
  ctx.fillRect(0, PITCH.height - 30, PITCH.width, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows move   •   Space shoot   •   K pass   •   Click pitch to pass there   •   Shift sprint   •   M mute', PITCH.width / 2, PITCH.height - 15);
}

export function drawTitleScreen(ctx, nowMs) {
  ctx.fillStyle = 'rgba(6,18,10,0.72)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER STRIKERS', PITCH.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Ember Strikers  vs  Azure Tide  —  a 2-minute match', PITCH.width / 2, 246);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Move: WASD / arrows   •   Shoot: Space   •   Pass: K or click the pitch', PITCH.width / 2, 300);
  ctx.fillText('Sprint: Shift (watch stamina)   •   Tackle by running into the carrier', PITCH.width / 2, 326);
  const pulse = 0.65 + Math.sin(nowMs / 350) * 0.35;
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', PITCH.width / 2, 396);
}

export function drawFullTime(ctx, score, winnerText) {
  ctx.fillStyle = 'rgba(6,18,10,0.78)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawBanner(ctx, 'FULL TIME', winnerText, '#ffffff');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Ember Strikers ${score.home} — ${score.away} Azure Tide`, PITCH.width / 2, 372);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', PITCH.width / 2, 420);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
