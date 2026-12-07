// Team AI for Ember Strikers: pressing, support runs, shooting choices and
// goalkeeping. The away team is fully AI; the home team's off-ball players
// hold shape and make runs while the player controls one of them.

import { PITCH, PLAYER, BALL, attackGoal, goalmouth } from './config.js';
import { movePlayer, clampToPitch, kickBall, nearestToBall } from './physics.js';

function dirTo(p, x, y) {
  const dx = x - p.x;
  const dy = y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, dist: len };
}

function driftHome(p, weight) {
  // Pull a player back toward their formation spot; weight 0..1.
  const d = dirTo(p, p.homeX, p.homeY);
  if (d.dist < 12) return { x: 0, y: 0 };
  return { x: d.x * weight, y: d.y * weight };
}

export function updateGoalkeeper(p, ball) {
  // Shuffle along the goal line, tracking the ball's angle, and rush out
  // only when the ball is close and loose.
  const g = goalmouth(p.team);
  const guardX = p.team === 'home'
    ? PITCH.margin + 14
    : PITCH.width - PITCH.margin - 14;
  const cy = PITCH.height / 2;
  const ballAngle = Math.atan2(ball.y - cy, ball.x - guardX);
  const targetY = cy + Math.sin(ballAngle) * 52;
  const ballClose = Math.hypot(ball.x - guardX, ball.y - targetY) < 130;
  let tx = guardX;
  let ty = Math.min(Math.max(targetY, g.y0 - 20), g.y1 + 20);
  if (ballClose && !ball.owner) {
    tx = ball.x;
    ty = ball.y;
  }
  const d = dirTo(p, tx, ty);
  const sprint = d.dist > 90;
  movePlayer(p, d.dist > 6 ? d.x : 0, d.dist > 6 ? d.y : 0, sprint);
  clampToPitch(p, true);
}

function chooseShotTarget(p, ball, keeper) {
  // Pick the far post from the keeper: aim at the corner away from the keeper.
  // If the keeper is central, take the post with the clearer lane.
  const goal = attackGoal(p.team);
  const farY = keeper && keeper.y < PITCH.height / 2 ? goal.y1 - 8 : goal.y0 + 8;
  return { x: goal.x, y: farY };
}

export function updateAiPlayer(p, mates, foes, ball, state) {
  const goal = attackGoal(p.team);
  const ownGoal = goalmouth(p.team);
  const hasBall = ball.owner === p;
  const mateHasBall = ball.owner && ball.owner.team === p.team;
  const foeHasBall = ball.owner && ball.owner.team !== p.team;
  const loose = !ball.owner;

  if (hasBall) {
    // Dribble toward goal; shoot inside the box, pass if a mate is open.
    const dGoal = dirTo(p, goal.x, PITCH.height / 2);
    const inRange = Math.abs(p.x - goal.x) < 260;
    if (inRange && p.kickCooldown <= 0) {
      const t = chooseShotTarget(p, ball, state.keeper);
      kickBall(ball, p.x, p.y, t.x, t.y, BALL.shootPower, 3.2);
      p.kickCooldown = 40;
      state.onShoot(p);
      return;
    }
    // A presser is close: slip a pass to the most advanced open mate.
    const presser = nearestToBall(foes, ball);
    const pressDist = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
    if (pressDist < 55 && p.kickCooldown <= 0) {
      const mate = bestPassTarget(p, mates, foes, goal);
      if (mate) {
        kickBall(ball, p.x, p.y, mate.x + mate.vx * 8, mate.y + mate.vy * 8, BALL.passPower, 0);
        p.kickCooldown = 30;
        state.onPass(p);
        return;
      }
    }
    // Dribble: veer away from the nearest foe while advancing.
    let mx = dGoal.x;
    let my = dGoal.y;
    const foe = nearestToBall(foes, ball);
    if (foe) {
      const fd = Math.hypot(foe.x - p.x, foe.y - p.y);
      if (fd < 70) {
        mx += (p.x - foe.x) / fd * 0.9;
        my += (p.y - foe.y) / fd * 0.9;
      }
    }
    const len = Math.hypot(mx, my) || 1;
    movePlayer(p, mx / len, my / len, false);
    clampToPitch(p, false);
    return;
  }

  if (mateHasBall || loose) {
    // Chase the loose ball when closest; otherwise support the attack.
    const closest = nearestToBall(mates, ball);
    if (closest === p) {
      const d = dirTo(p, ball.x, ball.y);
      const sprint = d.dist > 120;
      movePlayer(p, d.x, d.y, sprint);
    } else {
      // Make a run: push up the pitch ahead of the ball carrier.
      const carrier = ball.owner;
      const aheadX = carrier ? carrier.x + (p.team === 'home' ? 90 : -90) : p.homeX;
      const laneY = p.homeY + (ball.y - PITCH.height / 2) * 0.25;
      const d = dirTo(p, aheadX, laneY);
      const home = driftHome(p, 0.25);
      movePlayer(p, d.x * 0.7 + home.x, d.y * 0.7 + home.y, false);
    }
    clampToPitch(p, false);
    return;
  }

  if (foeHasBall) {
    // Press: the closest two hunt the carrier, the rest drop into shape.
    const carrier = ball.owner;
    const sorted = [...mates].sort((a, b) =>
      Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    const rank = sorted.indexOf(p);
    if (rank < 2) {
      const d = dirTo(p, carrier.x, carrier.y);
      movePlayer(p, d.x, d.y, true);
    } else {
      // Goal-side: sit between the carrier and our own goal.
      const gx = (carrier.x + ownGoal.x * 1.6) / 2.6;
      const gy = (carrier.y + PITCH.height / 2 * 1.6) / 2.6;
      const d = dirTo(p, gx, gy);
      const home = driftHome(p, 0.3);
      movePlayer(p, d.x * 0.6 + home.x, d.y * 0.6 + home.y, false);
    }
    clampToPitch(p, false);
    return;
  }
}

function bestPassTarget(p, mates, foes, goal) {
  // The mate furthest upfield who is not tightly marked.
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === p || m.role === 'GK') continue;
    const forward = p.team === 'home' ? m.x - p.x : p.x - m.x;
    if (forward < -10) continue; // never pass backwards into trouble
    const foe = nearestToBall(foes, m);
    const markDist = foe ? Math.hypot(foe.x - m.x, foe.y - m.y) : 999;
    const score = forward * 0.6 + Math.min(markDist, 120) - Math.hypot(m.x - p.x, m.y - p.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function pickControlledPlayer(homePlayers, ball, current) {
  // Switch control to the home player nearest the ball when possession changes
  // or the ball is loose; keep the current one while they still hold it.
  if (ball.owner && ball.owner.team === 'home') return ball.owner;
  if (current && ball.owner === current) return current;
  const nearest = nearestToBall(homePlayers, ball);
  if (!nearest) return current;
  if (current && nearest !== current) {
    const dNew = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
    const dCur = Math.hypot(current.x - ball.x, current.y - ball.y);
    if (dNew < dCur - 40 || !ball.owner) return nearest;
    return current;
  }
  return nearest;
}
