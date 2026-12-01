// Emberfall — Survive the Long Night.
// Every tuning number, colour and control in one place. The world is one
// fixed 1280x720 field, shown whole: the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full day is this many seconds of daylight, then this many of night. */
export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;

/** Survive this many nights to win the long night; the game then runs on. */
export const NIGHTS_TO_WIN = 3;

/** Player health and hunger. */
export const MAX_HP = 100;
export const MAX_HUNGER = 100;
/** Hunger drained per second; starving (hunger 0) drains health instead. */
export const HUNGER_DRAIN = 0.55;
export const STARVE_DRAIN = 2.0;
/** Health regained per second while well fed. */
export const FED_REGEN = 1.2;

/** Walk speed, px/s. */
export const WALK_SPEED = 215;
/** Player body radius, px. */
export const PLAYER_RADIUS = 15;

/** Axe swing: range, damage, cooldown in seconds. */
export const AXE = { range: 62, arc: 1.9, damage: 34, cooldown: 0.42 };

/** Gathering: seconds of chopping/picking per hit, hits per node. */
export const GATHER = {
  tree: { time: 0.55, hits: 3, yield: 2, resource: 'wood' },
  rock: { time: 0.65, hits: 3, yield: 2, resource: 'stone' },
  bush: { time: 0.4, hits: 1, yield: 3, resource: 'berry' },
  mushroom: { time: 0.4, hits: 1, yield: 2, resource: 'mushroom' },
};

/** How close the player must stand to gather or strike, px. */
export const INTERACT_RANGE = 64;

/** Crafting recipes, paid from the inventory. */
export const RECIPES = {
  wall: { wood: 4, stone: 0, name: 'Wooden wall', key: '1' },
  torch: { wood: 2, stone: 1, name: 'Torch', key: '2' },
  fire: { wood: 5, stone: 0, name: 'Feed the fire', key: '3' },
};

/** Campfire fuel: seconds of burn per unit of wood fed, max fuel. */
export const FIRE = { perWood: 18, max: 120, start: 45, nightDrain: 1.0, dayDrain: 0.5 };

/** Wolves: health, speed, damage, how far they notice the player. */
export const WOLF = {
  hp: 68,
  speed: 132,
  speedNight: 168,
  damage: 9,
  attackRange: 34,
  attackCooldown: 0.9,
  senseRange: 420,
  fireFearRange: 150,
  dropMeat: 2,
};

/** Wolves that arrive each night (night 1, 2, 3, then +1). */
export const WOLVES_PER_NIGHT = [2, 3, 4];

/** Eating: hunger restored. Berries are food; mushrooms restore less. */
export const FOOD = { berry: 22, mushroom: 12, meat: 34 };

/** World dressing: how many of each node the field holds. */
export const WORLD_COUNT = { trees: 11, rocks: 7, bushes: 8, mushrooms: 6, flowers: 46, grass: 170 };

/** Keyboard controls, as KeyboardEvent.code values. */
export const CONTROLS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  gather: 'KeyE',
  attack: 'Space',
  eat: 'KeyQ',
  buildWall: 'Digit1',
  buildTorch: 'Digit2',
  feedFire: 'Digit3',
  confirm: 'Enter',
  pause: 'KeyP',
  mute: 'KeyM',
};

export const PALETTE = {
  // Day sky and light.
  skyDay: '#8ec9ee',
  skyDusk: '#f2a35e',
  skyNight: '#0b1026',
  sun: '#ffd97a',
  sunCore: '#fff3c4',
  moon: '#e8ecff',
  // Ground.
  grass: '#5da244',
  grassDark: '#4c8a38',
  grassLight: '#79bd58',
  dirt: '#8a6a44',
  dirtDark: '#6e5334',
  path: '#a08050',
  pond: '#3f8fb5',
  pondDeep: '#2a6b8f',
  pondShine: '#9fd4e8',
  // Flora and stone.
  treeTrunk: '#6b4423',
  treeTrunkDark: '#4e3018',
  treeLeaf: '#2f7d32',
  treeLeafLight: '#4da34d',
  treeLeafDark: '#226126',
  rock: '#8d9299',
  rockDark: '#6b7076',
  rockLight: '#b9bec4',
  bushLeaf: '#3e8e41',
  berry: '#d63c4e',
  mushroomCap: '#d94f3d',
  mushroomStem: '#f2e3c6',
  flower: ['#ff8fb3', '#ffd23d', '#c9a7ff', '#ffffff'],
  // Fire and light.
  fireCore: '#ffe9a3',
  fireMid: '#ff9a2f',
  fireEdge: '#e2481f',
  ember: '#ffb347',
  glowWarm: 'rgba(255, 170, 60, 0.55)',
  nightTint: 'rgba(8, 12, 38, 0.82)',
  // Creatures.
  playerSkin: '#e8a06a',
  playerCoat: '#b3541e',
  playerCoatDark: '#7e3a12',
  playerHat: '#5b3a1e',
  playerPants: '#3a4a6b',
  axeHandle: '#7a5230',
  axeHead: '#c8ccd2',
  wolfFur: '#4a4a58',
  wolfFurDark: '#33333f',
  wolfBelly: '#8d8d9c',
  wolfEye: '#ffd23d',
  wolfEyeAngry: '#ff4b2e',
  // Interface.
  text: '#fff6e8',
  textDark: '#241a12',
  muted: '#d8c3a5',
  panel: 'rgba(16, 12, 8, 0.78)',
  panelBorder: '#8a6a4a',
  hpFull: '#7ed957',
  hpMid: '#ffd23d',
  hpLow: '#ff4b2e',
  hpEmpty: '#3a2430',
  hungerFull: '#ffb347',
  hungerEmpty: '#5a3a22',
  fireFull: '#ff9a2f',
  fireEmpty: '#4a2c14',
  barBack: 'rgba(0, 0, 0, 0.55)',
  toast: 'rgba(16, 12, 8, 0.85)',
  banner: '#ffd23d',
  shadow: 'rgba(0, 0, 0, 0.35)',
  vignette: 'rgba(0, 0, 0, 0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
