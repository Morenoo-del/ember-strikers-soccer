// Screenshot scenes for Ember Strikers: ?shot=start|play|goal|end freezes a
// real moment of the game so the screenshots are renders of its own code.
// The scene is built from the same state the live game uses — same players,
// same ball, same scoreboard — only the clock and the banner are staged.

import { PITCH } from './config.js';

export function readShotParam() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

// Place the teams in a kick-off shape: forwards near the centre spot,
// defenders and keeper in their own half.
export function lineUpKickoff(game, attackingTeam) {
  const { players, ball } = game;
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
  }
  ball.x = PITCH.width / 2;
  ball.y = PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.trail = [];
  if (attackingTeam === 'home') {
    const fw = players.find((p) => p.team === 'home' && p.role === 'FW');
    ball.owner = fw;
  }
}

export function applyShot(game, shot) {
  // Returns true when a scene was staged (the game then renders frozen).
  if (!shot) return false;
  const { players, ball } = game;

  if (shot === 'start') {
    lineUpKickoff(game, 'home');
    game.phase = 'title';
    game.clock = 120;
    game.score = { home: 0, away: 0 };
    return true;
  }

  if (shot === 'play') {
    // Mid-match: Ember lead 1–0, the ball is loose in midfield with a
    // striker chasing it and the clock running at 01:12. The away keeper
    // is off his line, tracking the danger.
    game.phase = 'play';
    game.clock = 72;
    game.score = { home: 1, away: 0 };
    game.excitement = 0.35;
    lineUpKickoff(game, null);
    ball.x = 560;
    ball.y = 260;
    ball.vx = 3.2;
    ball.vy = 1.4;
    ball.trail = [
      { x: 520, y: 252 }, { x: 530, y: 254 }, { x: 540, y: 256 },
      { x: 548, y: 257 }, { x: 554, y: 259 },
    ];
    const striker = players.find((p) => p.team === 'home' && p.role === 'FW');
    striker.x = 500;
    striker.y = 300;
    striker.facing = Math.atan2(ball.y - striker.y, ball.x - striker.x);
    const chaser = players.find((p) => p.team === 'away' && p.role === 'MF');
    chaser.x = 640;
    chaser.y = 330;
    const winger = players.find((p) => p.team === 'home' && p.role === 'MF');
    winger.x = 430;
    winger.y = 180;
    game.controlled = striker;
    return true;
  }

  if (shot === 'goal') {
    // The goal moment: the ball is in the Azure net, GOAL! banner up,
    // crowd jumping, Ember 2–0 up with 00:47 left.
    game.phase = 'goal';
    game.clock = 47;
    game.score = { home: 2, away: 0 };
    game.excitement = 1;
    game.banner = { title: 'GOAL!', sub: 'Ember Strikers score again!', colour: '#ffd23f' };
    lineUpKickoff(game, null);
    ball.x = PITCH.width - PITCH.margin - 8;
    ball.y = PITCH.height / 2 - 12;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail = [
      { x: 780, y: 300 }, { x: 820, y: 296 }, { x: 860, y: 292 },
      { x: 890, y: 290 }, { x: 905, y: 288 },
    ];
    const scorer = players.find((p) => p.team === 'home' && p.role === 'FW');
    scorer.x = 800;
    scorer.y = 330;
    scorer.facing = Math.PI;
    const keeper = players.find((p) => p.team === 'away' && p.role === 'GK');
    keeper.x = PITCH.width - PITCH.margin - 6;
    keeper.y = PITCH.height / 2 + 52;
    game.controlled = scorer;
    return true;
  }

  if (shot === 'end') {
    // Full time: Ember win 3–1, the final whistle blown, restart offered.
    game.phase = 'fulltime';
    game.clock = 0;
    game.score = { home: 3, away: 1 };
    game.excitement = 0.8;
    game.winnerText = 'Ember Strikers win 3–1!';
    lineUpKickoff(game, null);
    ball.x = PITCH.width / 2;
    ball.y = PITCH.height / 2;
    return true;
  }

  return false;
}
