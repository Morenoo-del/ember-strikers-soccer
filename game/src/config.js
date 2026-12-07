// Ember Strikers — shared tuning: pitch size, teams, physics and match rules.
// Every number the rest of the game reads lives here, so balancing is one edit.

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // grass border between the canvas edge and the touchline
  goalDepth: 26,
  goalWidth: 150,
};

export const MATCH = {
  lengthSeconds: 120, // a 2:00 match, then the full-time screen
  goalPauseSeconds: 2.6, // how long the GOAL! banner holds before kick-off
  kickoffCountdownSeconds: 1.2,
};

export const BALL = {
  radius: 9,
  friction: 0.985, // kept per frame at 60fps
  maxSpeed: 13,
  kickPower: 7.5,
  shootPower: 13.5,
  passPower: 9.5,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 2.6,
  sprintSpeed: 4.1,
  staminaMax: 100,
  staminaDrain: 0.55, // per frame while sprinting
  staminaRegen: 0.28, // per frame while not sprinting
  staminaMinToSprint: 12,
  controlRadius: 30, // ball counts as controlled inside this range
  tackleRadius: 24,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Strikers',
    short: 'EMB',
    shirt: '#e8491d',
    trim: '#ffd23f',
    socks: '#7a1d05',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Azure Tide',
    short: 'AZU',
    shirt: '#1d6fe8',
    trim: '#bfe3ff',
    socks: '#0a2f66',
    attackRight: false,
  },
};

// Crowd dots drawn in the stands; each one gets a seat, a colour and a bounce phase.
export const CROWD = {
  rowsTop: 2,
  rowsBottom: 2,
  seatGap: 13,
  colours: ['#ffd23f', '#ff8a5c', '#7ec8ff', '#ffffff', '#ff5c8a', '#8affc1'],
};

// A shot from distance travels; keep the ball readable at speed.
export const BALL_TRAIL = 7; // fading ghost circles drawn behind a fast ball

export function goalmouth(teamKey) {
  // The goal a team defends: home defends the left goal, away the right.
  const cy = PITCH.height / 2;
  const half = PITCH.goalWidth / 2;
  if (teamKey === 'home') {
    return { x: PITCH.margin, y0: cy - half, y1: cy + half };
  }
  return { x: PITCH.width - PITCH.margin, y0: cy - half, y1: cy + half };
}

export function attackGoal(teamKey) {
  return goalmouth(teamKey === 'home' ? 'away' : 'home');
}
