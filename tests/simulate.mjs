// Headless logic tests for Emberfall: no browser, no DOM — the world's own
// rules, run twice, must agree byte for byte. Run: node tests/simulate.mjs
import { createRandom } from '../game/src/random.js';
import {
  DAY_SECONDS, NIGHT_SECONDS,
} from '../game/src/config.js';
import {
  createWorld, EVENT_DAY, EVENT_NIGHT, EVENT_OVER, nearestNode, PHASE_OVER,
  PHASE_PLAY, spawnWolf, stepWorld,
} from '../game/src/world.js';

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name} ${detail}`);
  }
}

function idle() {
  return { move: { x: 0, y: 0 }, gather: false, attack: false, eat: false, build: null, feed: false };
}

function snapshot(world) {
  const round = (n) => Math.round(n * 1000) / 1000;
  return JSON.stringify({
    day: world.day,
    period: world.period,
    periodT: round(world.periodT),
    fireFuel: round(world.fireFuel),
    player: {
      x: round(world.player.x), y: round(world.player.y),
      hp: round(world.player.hp), hunger: round(world.player.hunger),
    },
    inv: world.inventory,
    nodes: world.nodes.map((n) => [n.kind, round(n.x), round(n.y), n.hits]),
    walls: world.walls.map((w) => [round(w.x), round(w.y)]),
    torches: world.torches.map((t) => [round(t.x), round(t.y)]),
    wolves: world.wolves.map((w) => [round(w.x), round(w.y), w.hp, w.state]),
  });
}

function runScript(seed, seconds) {
  const world = createWorld(createRandom(seed));
  const pilot = (w) => {
    const intent = idle();
    const node = nearestNode(w, w.player.x, w.player.y, 900);
    if (node) {
      const dx = node.x - w.player.x;
      const dy = node.y - w.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 30) intent.move = { x: dx / d, y: dy / d };
      else intent.gather = true;
    }
    return intent;
  };
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) stepWorld(world, pilot(world));
  return snapshot(world);
}

// 1. Determinism: the same seed and the same script give the same world.
{
  const a = runScript(1, 120);
  const b = runScript(1, 120);
  check('deterministic 2x byte-identical (120s scripted)', a === b);
}

// 2. Day turns to night on schedule, and the wolves come with it.
{
  const world = createWorld(createRandom(7));
  let events = 0;
  for (let i = 0; i < DAY_SECONDS * 60 + 5; i += 1) events |= stepWorld(world, idle());
  check('day ends in night after DAY_SECONDS', world.period === 'night', `period=${world.period}`);
  check('wolves spawn at nightfall', world.wolves.length >= 2, `wolves=${world.wolves.length}`);
  check('night event fires', Boolean(events & EVENT_NIGHT));
}

// 3. Gathering: a tree by the player gives wood and loses hits.
{
  const world = createWorld(createRandom(3));
  const tree = world.nodes.find((n) => n.kind === 'tree');
  world.player.x = tree.x + 40;
  world.player.y = tree.y;
  const woodBefore = world.inventory.wood;
  const hitsBefore = tree.hits;
  for (let i = 0; i < 60 * 3; i += 1) stepWorld(world, { ...idle(), gather: true });
  check('chopping yields wood', world.inventory.wood > woodBefore, `wood=${world.inventory.wood}`);
  check('tree loses hits', tree.hits < hitsBefore, `hits=${tree.hits}`);
}

// 4. Eating restores hunger and spends the food.
{
  const world = createWorld(createRandom(3));
  world.player.hunger = 40;
  world.inventory.berry = 2;
  stepWorld(world, { ...idle(), eat: true });
  check('eating a berry restores hunger', world.player.hunger > 40, `hunger=${world.player.hunger}`);
  check('eating spends the berry', world.inventory.berry === 1);
}

// 5. Building spends wood and raises a wall; feeding spends wood and fuels the fire.
{
  const world = createWorld(createRandom(3));
  world.inventory.wood = 10;
  world.player.x = 640;
  world.player.y = 480;
  world.player.facing = -Math.PI / 2;
  stepWorld(world, { ...idle(), build: 'wall' });
  check('wall built for 4 wood', world.walls.length === 1 && world.inventory.wood === 6, `walls=${world.walls.length} wood=${world.inventory.wood}`);
  world.player.x = 640;
  world.player.y = 400;
  const fuelBefore = world.fireFuel;
  stepWorld(world, { ...idle(), feed: true });
  check('feeding the fire adds fuel', world.fireFuel > fuelBefore, `fuel=${world.fireFuel}`);
}

// 6. A wolf at night closes in and bites; the axe answers it.
{
  const world = createWorld(createRandom(5));
  world.period = 'night';
  world.periodT = 1;
  const wolf = spawnWolf(world, world.player.x + 60, world.player.y);
  const hpBefore = world.player.hp;
  let bitten = false;
  for (let i = 0; i < 60 * 6 && !bitten; i += 1) {
    stepWorld(world, idle());
    if (world.player.hp < hpBefore) bitten = true;
  }
  check('wolf bites the player at night', bitten, `hp=${world.player.hp}`);
  // The axe: put the player in range, swing, watch the wolf fall.
  world.player.hp = 100;
  const w2 = spawnWolf(world, world.player.x + 40, world.player.y);
  w2.hp = 20;
  world.player.facing = 0;
  stepWorld(world, { ...idle(), attack: true, aimX: w2.x, aimY: w2.y });
  check('axe kills a weak wolf and drops meat', world.kills === 1 && world.inventory.meat === 2, `kills=${world.kills} meat=${world.inventory.meat}`);
}

// 7. Death ends the game; three dawns win it.
{
  const world = createWorld(createRandom(9));
  world.player.hp = 5;
  world.period = 'night';
  world.periodT = 1;
  spawnWolf(world, world.player.x + 30, world.player.y);
  let events = 0;
  for (let i = 0; i < 60 * 10 && world.phase === PHASE_PLAY; i += 1) events |= stepWorld(world, idle());
  check('game over when health reaches zero', world.phase === PHASE_OVER && Boolean(events & EVENT_OVER), `phase=${world.phase}`);

  const world2 = createWorld(createRandom(9));
  for (let night = 0; night < 3; night += 1) {
    world2.period = 'night';
    world2.periodT = NIGHT_SECONDS - 0.01;
    stepWorld(world2, idle());
  }
  check('three survived nights wins the long night', world2.won === true && world2.nightsSurvived === 3, `won=${world2.won} nights=${world2.nightsSurvived}`);
}

// 8. The fire going out is noticed, and wood relights it.
{
  const world = createWorld(createRandom(11));
  world.fireFuel = 0.05;
  world.inventory.wood = 3;
  let events = 0;
  for (let i = 0; i < 60 && world.fireLit; i += 1) events |= stepWorld(world, idle());
  check('fire goes out at zero fuel', world.fireLit === false);
  world.player.x = 640;
  world.player.y = 400;
  stepWorld(world, { ...idle(), feed: true });
  check('wood relights the fire', world.fireLit === true && world.fireFuel > 0, `fuel=${world.fireFuel}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
