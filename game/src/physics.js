// Ball and player physics for Ember Strikers: movement, friction, kicks,
// tackles, goal detection and the post bounce. Pure numbers in, numbers out.

import { PITCH, BALL, PLAYER, goalmouth } from './config.js';

// Frame-rate independence: the loop measures real dt and tells physics how
// much of a 60fps frame this frame is worth, so the game plays the same at
// 8fps in a software renderer as at 60fps in a real browser.
let timeScale = 1;
export function setTimeScale(s) {
  timeScale = Math.min(Math.max(s, 0.25), 6);
}

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the pitch; a shot rises, then falls
    vz: 0,
    owner: null, // player object dribbling the ball, or null when loose
    lastTouch: null,
    trail: [],
    grace: 0, // frames after a kick during which nobody may collect it
  };
}

export function makePlayer(teamKey, role, x, y) {
  return {
    team: teamKey,
    role, // 'GK', 'DF', 'MF', 'FW'
    homeX: x,
    homeY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    facing: teamKey === 'home' ? 0 : Math.PI, // radians; home attacks right
    kickCooldown: 0,
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.width / 2;
  ball.y = PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.trail = [];
  ball.grace = 0;
}

export function stepBall(ball, onPost) {
  if (ball.owner) {
    // Dribbled: the ball rides just ahead of its owner's facing direction.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * (PLAYER.radius + BALL.radius - 2);
    ball.y = o.y + Math.sin(o.facing) * (PLAYER.radius + BALL.radius - 2);
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.z = 0;
    ball.vz = 0;
    return null;
  }

  ball.x += ball.vx * timeScale;
  ball.y += ball.vy * timeScale;
  const friction = Math.pow(BALL.friction, timeScale);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.hypot(ball.vx, ball.vy) < 0.08) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // A shot rises and falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * timeScale;
    ball.vz -= 0.55 * timeScale;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Motion trail for a fast ball, so it reads at speed.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();

  return bounceWalls(ball, onPost);
}

function bounceWalls(ball, onPost) {
  const top = PITCH.margin;
  const bottom = PITCH.height - PITCH.margin;
  const left = PITCH.margin;
  const right = PITCH.width - PITCH.margin;
  const homeGoal = goalmouth('home');
  const awayGoal = goalmouth('away');
  const inHomeMouth = ball.y > homeGoal.y0 && ball.y < homeGoal.y1;
  const inAwayMouth = ball.y > awayGoal.y0 && ball.y < awayGoal.y1;

  if (ball.y < top + BALL.radius) { ball.y = top + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > bottom - BALL.radius) { ball.y = bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.6; }

  // Left wall: a goal if the ball crosses inside the mouth, else a bounce.
  if (ball.x < left + BALL.radius) {
    if (inHomeMouth && ball.z < 26) return 'away-goal';
    ball.x = left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.6;
    if (Math.abs(ball.vx) > 4 && onPost) onPost();
  }
  if (ball.x > right - BALL.radius) {
    if (inAwayMouth && ball.z < 26) return 'home-goal';
    ball.x = right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.6;
    if (Math.abs(ball.vx) > 4 && onPost) onPost();
  }

  // Goal posts: the ball pings off the two uprights of each goal.
  for (const g of [homeGoal, awayGoal]) {
    for (const py of [g.y0, g.y1]) {
      const dx = ball.x - g.x;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 4 && d > 0.01) {
        const push = (BALL.radius + 4 - d) / d;
        ball.x += dx * push;
        ball.y += dy * push;
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed > 3) {
          ball.vx = (dx / d) * speed * 0.7;
          ball.vy = (dy / d) * speed * 0.7;
          if (onPost) onPost();
        }
      }
    }
  }
  return null;
}

export function kickBall(ball, fromX, fromY, targetX, targetY, power, lift) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  const speed = Math.min(power, BALL.maxSpeed);
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift || 0;
  ball.z = 0;
  // Grace: nobody collects the ball right after a kick, or the kicker
  // would catch their own shot on the next frame.
  ball.grace = 15;
}

export function movePlayer(p, dirX, dirY, sprint) {
  const wantSprint = sprint && p.stamina > PLAYER.staminaMinToSprint;
  const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * timeScale;
  p.sprinting = wantSprint && (dirX !== 0 || dirY !== 0);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * timeScale);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * timeScale);

  p.vx = dirX * speed;
  p.vy = dirY * speed;
  p.x += p.vx;
  p.y += p.vy;
  if (dirX !== 0 || dirY !== 0) p.facing = Math.atan2(dirY, dirX);
  if (p.kickCooldown > 0) p.kickCooldown -= timeScale;
}

export function clampToPitch(p, isGoalkeeper) {
  const top = PITCH.margin + PLAYER.radius;
  const bottom = PITCH.height - PITCH.margin - PLAYER.radius;
  const left = PITCH.margin + PLAYER.radius;
  const right = PITCH.width - PITCH.margin - PLAYER.radius;
  p.x = Math.min(Math.max(p.x, left), right);
  p.y = Math.min(Math.max(p.y, top), bottom);
  // A goalkeeper may step a little into the goalmouth to collect the ball.
  if (isGoalkeeper) {
    const g = goalmouth(p.team);
    if (p.y > g.y0 - 6 && p.y < g.y1 + 6) {
      if (p.team === 'home') p.x = Math.max(p.x, PITCH.margin - PITCH.goalDepth + PLAYER.radius);
      else p.x = Math.min(p.x, PITCH.width - PITCH.margin + PITCH.goalDepth - PLAYER.radius);
    }
  }
}

export function separatePlayers(players) {
  // Two bodies cannot share a spot: push overlapping players apart.
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2 / d;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export function nearestToBall(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// A loose ball rolls to a stop; a dribbler keeps it glued. Either way the
// nearest player of the team in possession becomes the controlled one.
export function teamHasBall(players, ball) {
  return ball.owner ? ball.owner.team : null;
}
