// Ember Strikers — the game loop: state machine, possession, shooting and
// passing, the match clock, goals and the full-time screen.

import { PITCH, MATCH, BALL, PLAYER, TEAMS } from './config.js';
import { createInput, consumeEdges } from './input.js';
import { createAudio } from './audio.js';
import {
  makeBall, makePlayer, resetBallToCentre, stepBall, kickBall,
  movePlayer, clampToPitch, separatePlayers, nearestToBall, setTimeScale,
} from './physics.js';
import { updateAiPlayer, updateGoalkeeper, pickControlledPlayer } from './ai.js';
import {
  makeCrowd, drawPitch, drawCrowd, drawPlayers, drawBall, drawScoreboard,
  drawBanner, drawTitleScreen, drawFullTime, drawHintBar,
} from './render.js';
import { readShotParam, lineUpKickoff, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 5-a-side formations: keeper, defender, two midfielders, forward.
// Home attacks right, away attacks left; homeX/homeY are formation spots.
function buildTeam(teamKey) {
  const m = PITCH.margin;
  const w = PITCH.width - m * 2;
  const cy = PITCH.height / 2;
  const flip = teamKey === 'home' ? 0 : 1;
  const at = (fx) => (flip === 0 ? m + w * fx : PITCH.width - m - w * fx);
  const spots = [
    { role: 'GK', x: at(0.03), y: cy, number: 1 },
    { role: 'DF', x: at(0.24), y: cy, number: 4 },
    { role: 'MF', x: at(0.45), y: cy - 110, number: 8 },
    { role: 'MF', x: at(0.45), y: cy + 110, number: 10 },
    { role: 'FW', x: at(0.62), y: cy, number: 9 },
  ];
  return spots.map((s) => {
    const p = makePlayer(teamKey, s.role, s.x, s.y);
    p.number = s.number;
    return p;
  });
}

const game = {
  players: [...buildTeam('home'), ...buildTeam('away')],
  ball: makeBall(),
  score: { home: 0, away: 0 },
  clock: MATCH.lengthSeconds,
  phase: 'title', // title | play | goal | fulltime
  phaseTimer: 0,
  controlled: null,
  excitement: 0,
  banner: null,
  winnerText: '',
  frozen: false, // screenshot scenes render without simulating
  crowd: makeCrowd(seededRandom(20261207)),
};

// Keepers, found once by role: the shooter aims at the far post from them.
game.keeper_away = game.players.find((p) => p.team === 'away' && p.role === 'GK');
game.keeper_home = game.players.find((p) => p.team === 'home' && p.role === 'GK');

function homePlayers() { return game.players.filter((p) => p.team === 'home'); }
function awayPlayers() { return game.players.filter((p) => p.team === 'away'); }

function startMatch() {
  game.score = { home: 0, away: 0 };
  game.clock = MATCH.lengthSeconds;
  game.phase = 'play';
  game.phaseTimer = 0;
  game.excitement = 0;
  game.banner = null;
  lineUpKickoff(game, 'home');
  game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'FW');
  audio.unlock();
  audio.whistle(1);
}

function onGoal(scoringTeam) {
  game.score[scoringTeam]++;
  game.phase = 'goal';
  game.phaseTimer = 0;
  game.excitement = 1;
  game.banner = {
    title: 'GOAL!',
    sub: scoringTeam === 'home' ? 'Ember Strikers score!' : 'Azure Tide score!',
    colour: scoringTeam === 'home' ? '#ffd23f' : '#7ec8ff',
  };
  audio.goalCheer();
  audio.whistle(1);
}

function endMatch() {
  game.phase = 'fulltime';
  game.phaseTimer = 0;
  game.excitement = 0.8;
  const { home, away } = game.score;
  game.winnerText = home > away
    ? 'Ember Strikers win!'
    : away > home ? 'Azure Tide win!' : 'A hard-fought draw!';
  audio.whistle(3);
}

function tryShoot() {
  const p = game.controlled;
  const ball = game.ball;
  if (!p || ball.owner !== p || p.kickCooldown > 0) return;
  const goalX = TEAMS.home.attackRight ? PITCH.width - PITCH.margin : PITCH.margin;
  // Aim at the far corner from the keeper, with a little error when tired.
  const keeper = game['keeper_away'];
  const err = (1 - p.stamina / 100) * 26;
  const aimY = keeper && keeper.y < PITCH.height / 2
    ? PITCH.height / 2 + 62 + err
    : PITCH.height / 2 - 62 - err;
  kickBall(ball, p.x, p.y, goalX, aimY, BALL.shootPower, 3.4);
  p.kickCooldown = 45;
  p.stamina = Math.max(0, p.stamina - 14);
  audio.kick(BALL.shootPower);
}

function tryPass(target) {
  const p = game.controlled;
  const ball = game.ball;
  if (!p || ball.owner !== p || p.kickCooldown > 0) return;
  let mate = null;
  if (target) {
    // Pass toward the click: the mate nearest that point.
    let bestD = Infinity;
    for (const m of homePlayers()) {
      if (m === p || m.role === 'GK') continue;
      const d = Math.hypot(m.x - target.x, m.y - target.y);
      if (d < bestD) { bestD = d; mate = m; }
    }
  } else {
    // K pass: the most advanced open mate.
    let bestScore = -Infinity;
    for (const m of homePlayers()) {
      if (m === p || m.role === 'GK') continue;
      const forward = m.x - p.x;
      const foe = nearestToBall(awayPlayers(), m);
      const mark = foe ? Math.hypot(foe.x - m.x, foe.y - m.y) : 999;
      const score = forward + Math.min(mark, 120);
      if (score > bestScore) { bestScore = score; mate = m; }
    }
  }
  if (!mate) return;
  kickBall(ball, p.x, p.y, mate.x + mate.vx * 10, mate.y + mate.vy * 10, BALL.passPower, 0);
  p.kickCooldown = 28;
  audio.pass();
}

function tryTackle() {
  // Running into the carrier wins the ball when close and the carrier is slow.
  const ball = game.ball;
  if (!ball.owner || ball.owner.team === 'home') return;
  const carrier = ball.owner;
  const tackler = nearestToBall(homePlayers(), carrier);
  if (!tackler) return;
  const d = Math.hypot(tackler.x - carrier.x, tackler.y - carrier.y);
  if (d < PLAYER.tackleRadius && Math.hypot(carrier.vx, carrier.vy) < 3.2) {
    ball.owner = tackler;
    ball.lastTouch = tackler;
    audio.kick(3);
  }
}

function update(dt) {
  if (game.frozen) return;
  // Scale the frame: dt seconds at 60fps is 1, slower frames count more.
  setTimeScale(dt * 60);
  const ball = game.ball;

  if (game.phase === 'title') {
    if (input.confirmPressed || input.clickPass) {
      startMatch();
    }
    return;
  }

  if (game.phase === 'fulltime') {
    if (input.restartPressed) startMatch();
    if (input.clickPass) startMatch();
    return;
  }

  if (game.phase === 'goal') {
    game.phaseTimer += dt;
    game.excitement = Math.max(0, 1 - game.phaseTimer / 3);
    if (game.phaseTimer >= MATCH.goalPauseSeconds) {
      // Kick off to the team that conceded.
      const conceded = game.banner.sub.includes('Ember') ? 'away' : 'home';
      lineUpKickoff(game, conceded);
      game.phase = 'play';
      game.banner = null;
      game.controlled = pickControlledPlayer(homePlayers(), ball, game.controlled);
    }
    return;
  }

  // --- play phase ---
  game.clock -= dt;
  if (game.clock <= 0) {
    game.clock = 0;
    endMatch();
    return;
  }
  game.excitement = Math.max(0, game.excitement - dt * 0.15);

  // The player controls the home player nearest the ball.
  game.controlled = pickControlledPlayer(homePlayers(), ball, game.controlled);
  const c = game.controlled;
  if (c && c.role !== 'GK') {
    movePlayer(c, input.moveX, input.moveY, input.sprint);
    clampToPitch(c, false);
  }

  // Player actions.
  if (input.shootPressed) tryShoot();
  if (input.passPressed) tryPass(null);
  if (input.clickPass) tryPass(input.clickPass);
  tryTackle();

  // AI: away team fully, home off-ball players in support. The ball carrier
  // runs their own branch inside updateAiPlayer, so only the human-controlled
  // player is skipped here.
  const awayKeeper = game.players.find((p) => p.team === 'away' && p.role === 'GK');
  const homeKeeper = game.players.find((p) => p.team === 'home' && p.role === 'GK');
  game.keeper_away = awayKeeper;
  game.keeper_home = homeKeeper;
  for (const p of game.players) {
    if (p === c) continue;
    if (p.role === 'GK') {
      updateGoalkeeper(p, ball);
    } else {
      updateAiPlayer(p, game.players.filter((q) => q.team === p.team), game.players.filter((q) => q.team !== p.team), ball, {
        onShoot: () => { audio.kick(BALL.shootPower); },
        onPass: () => { audio.pass(); },
        keeper: p.team === 'home' ? awayKeeper : homeKeeper,
      });
    }
  }
  // The dribbling AI carrier moves inside updateAiPlayer; the controlled
  // player's dribble is the ball following them in stepBall.

  // Ball pickup: a loose ball is collected by the first player who reaches
  // it — but not during the grace right after a kick.
  if (ball.grace > 0) ball.grace -= dt * 60;
  if (!ball.owner && ball.grace <= 0) {
    for (const p of game.players) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < PLAYER.controlRadius && ball.z < 20) {
        ball.owner = p;
        ball.lastTouch = p;
        break;
      }
    }
  }

  const goal = stepBall(ball, () => audio.post());
  if (goal === 'home-goal') onGoal('home');
  else if (goal === 'away-goal') onGoal('away');

  separatePlayers(game.players);
  for (const p of game.players) clampToPitch(p, p.role === 'GK');
}

function phaseLabel() {
  if (game.phase === 'title') return 'Kick-off — press ENTER';
  if (game.phase === 'goal') return 'Goal! Restarting play…';
  if (game.phase === 'fulltime') return 'Full time';
  if (game.clock <= 15) return 'Final minutes…';
  return game.clock > 60 ? 'First half' : 'Second half';
}

function render(nowMs) {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, game.crowd, game.excitement, nowMs);
  drawPitch(ctx);
  drawPlayers(ctx, game.players, game.controlled, game.ball);
  drawBall(ctx, game.ball);
  drawScoreboard(ctx, game.score, game.clock, phaseLabel());
  if (game.phase === 'play' || game.phase === 'goal') drawHintBar(ctx);
  if (game.banner && game.phase === 'goal') {
    drawBanner(ctx, game.banner.title, game.banner.sub, game.banner.colour);
  }
  if (game.phase === 'title') drawTitleScreen(ctx, nowMs);
  if (game.phase === 'fulltime') drawFullTime(ctx, game.score, game.winnerText);
}

// Mute toggle.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') audio.toggleMute();
});

let last = performance.now();
function frame(now) {
  // Clamp dt so a stalled tab does not teleport the ball; the physics
  // timeScale still keeps slow frames moving at near-real speed.
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  render(now);
  consumeEdges(input);
  window.__emberStrikersBooted = true;
  requestAnimationFrame(frame);
}

// Screenshot scenes freeze the simulation after staging.
const shot = readShotParam();
if (applyShot(game, shot)) {
  game.frozen = true;
  if (shot === 'start') {
    // The title screen still shows the lined-up teams behind it.
    game.phase = 'title';
  }
}

// Exposed for play-testing and debugging from the console.
window.__emberGame = game;

// The module loaded and ran: mark the boot now, not in the first frame,
// so the page's fallback never flashes on a slow first paint.
window.__emberStrikersBooted = true;
requestAnimationFrame(frame);
