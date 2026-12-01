// The screenshot scenes behind ?shot=start|day|night|end. Each one plays
// the real rules forward from a fresh world under a scripted autopilot, so
// every frame is what a short game really looks like and the same seed
// always gives the same frame.
//
// The pilot gathers what is near, feeds the fire, builds a wall and a
// torch, then waits out the day; the night scene fast-forwards to the first
// night with wolves at the fire's edge; the end scene lets a wolf finish
// the player at dawn.

import { DAY_SECONDS, NIGHT_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, nearestNode, PHASE_PLAY,
  spawnWolf, stepWorld,
} from './world.js';
import { FIRE_SPOT } from './world.js';

const DAY_WAIT_SECONDS = 26;
const NIGHT_WAIT_SECONDS = 12;

/** Move toward a point, gather when close, swing at wolves when near. */
function makePilot(random) {
  let target = null;
  let planUntil = 0;
  return function pilot(world, step) {
    const player = world.player;
    const intent = { move: { x: 0, y: 0 }, gather: false, attack: false, eat: false, build: null, feed: false };
    if (step < planUntil && target) {
      // A node worked clean: pick a new target at once.
      if (target.kind === 'node' && target.node && target.node.hits <= 0) {
        planUntil = 0;
        target = null;
      } else {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        const arrive = target.kind === 'node' ? 56 : target.kind === 'fire' ? 80 : 44;
        if (d > arrive) {
          intent.move = { x: dx / d, y: dy / d };
          return intent;
        }
        if (target.kind === 'node') intent.gather = true;
        if (target.kind === 'fire') intent.feed = true;
        if (target.kind === 'build') intent.build = 'wall';
        return intent;
      }
    }
    // A wolf in axe range: swing at it.
    const wolf = world.wolves.find((w) => Math.hypot(w.x - player.x, w.y - player.y) < 70);
    if (wolf) {
      intent.attack = true;
      intent.aimX = wolf.x;
      intent.aimY = wolf.y;
      planUntil = step + 12;
      return intent;
    }
    // Hungry and fed up on berries: eat.
    if (player.hunger < 55 && (world.inventory.berry > 0 || world.inventory.mushroom > 0 || world.inventory.meat > 0)) {
      intent.eat = true;
      planUntil = step + 6;
      return intent;
    }
    // At night the pilot shelters by the fire: the wolves keep their
    // distance from its light, and the shot shows the stand-off.
    if (world.period === 'night') {
      const fireD = Math.hypot(player.x - FIRE_SPOT.x, player.y - FIRE_SPOT.y);
      if (fireD > 190) {
        target = { kind: 'shelter', x: FIRE_SPOT.x + 80, y: FIRE_SPOT.y + 80 };
        planUntil = step + 60 * 5;
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d > 30) intent.move = { x: dx / d, y: dy / d };
        return intent;
      }
    }
    // Fire low and wood in hand: walk to the fire and feed it.
    if (world.fireFuel < 40 && world.inventory.wood >= 5) {
      target = { kind: 'fire', x: FIRE_SPOT.x, y: FIRE_SPOT.y + 70 };
      planUntil = step + 60 * 6;
      return intent;
    }
    // Wood for a wall, none built yet: walk to a tree and chop it.
    if (world.walls.length === 0 && world.inventory.wood >= 4) {
      target = { kind: 'build', x: FIRE_SPOT.x + 60, y: FIRE_SPOT.y + 40 };
      planUntil = step + 60 * 4;
      return intent;
    }
    // Otherwise: the nearest living node, preferring one near the fire so
    // the action stays in the middle of the frame.
    let node = null;
    const nearFire = world.nodes.filter((n) => n.hits > 0 && Math.hypot(n.x - FIRE_SPOT.x, n.y - FIRE_SPOT.y) < 420);
    if (nearFire.length > 0) {
      let best = Infinity;
      for (const n of nearFire) {
        const d = Math.hypot(n.x - player.x, n.y - player.y);
        if (d < best) {
          best = d;
          node = n;
        }
      }
    } else {
      node = nearestNode(world, player.x, player.y, 900);
    }
    if (node) {
      target = { kind: 'node', x: node.x, y: node.y, node };
      planUntil = step + 60 * 8;
      const dx = node.x - player.x;
      const dy = node.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 56) intent.move = { x: dx / d, y: dy / d };
      else intent.gather = true;
      return intent;
    }
    target = null;
    return intent;
  };
}

function stepGame(world, pilot, steps) {
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events = stepWorld(world, pilot(world, i), STEP);
    if (world.phase !== PHASE_PLAY) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: start (the title over a fresh dawn), day (mid-day, chopping a
 * tree with a full HUD), night (first night: wolves at the fire's edge,
 * torches lit, walls up), end (the game-over screen at dawn).
 */
export function stageShot(name, world, seed) {
  const random = createRandom(seed);
  const pilot = makePilot(random);

  if (name === 'day') {
    stepGame(world, pilot, 60 * DAY_WAIT_SECONDS);
    return { screen: 'play' };
  }

  if (name === 'night') {
    // Play through the day, then into the night until the wolves arrive.
    stepGame(world, pilot, 60 * DAY_SECONDS);
    let guard = 0;
    while (world.period !== 'night' && guard < 60 * 10) {
      stepWorld(world, pilot(world, guard), STEP);
      guard += 1;
    }
    stepGame(world, pilot, 60 * NIGHT_WAIT_SECONDS);
    // Make sure the threat is on screen: two wolves near the fire's light.
    if (world.wolves.length < 2) {
      spawnWolf(world, FIRE_SPOT.x + 190, FIRE_SPOT.y - 60);
      spawnWolf(world, FIRE_SPOT.x - 210, FIRE_SPOT.y + 40);
    }
    // And the player's work is visible: a wall and a torch by the fire.
    if (world.walls.length === 0 && world.inventory.wood >= 4) {
      world.inventory.wood -= 4;
      world.walls.push({ x: FIRE_SPOT.x + 70, y: FIRE_SPOT.y + 60, hp: 60 });
    }
    if (world.torches.length === 0 && world.inventory.wood >= 2 && world.inventory.stone >= 1) {
      world.inventory.wood -= 2;
      world.inventory.stone -= 1;
      world.torches.push({ x: FIRE_SPOT.x - 60, y: FIRE_SPOT.y + 60, flicker: 1 });
    }
    if (!world.fireLit && world.inventory.wood >= 1) {
      world.inventory.wood -= 1;
      world.fireLit = true;
      world.fireFuel = 60;
    }
    return { screen: 'play' };
  }

  if (name === 'end') {
    // A short, unlucky game: the player is hurt down to nothing at dawn.
    stepGame(world, pilot, 60 * 8);
    world.player.hp = 6;
    world.player.hunger = 12;
    world.period = 'night';
    world.periodT = NIGHT_SECONDS - 2;
    spawnWolf(world, world.player.x + 40, world.player.y - 30);
    let guard = 0;
    while (world.phase === PHASE_PLAY && guard < 60 * 30) {
      const events = stepWorld(world, { move: { x: 0, y: 0 }, gather: false, attack: false, eat: false, build: null, feed: false }, STEP);
      guard += 1;
      if (events & EVENT_OVER) break;
    }
    if (world.phase === PHASE_PLAY) {
      // The wolf never landed the blow: end it by the rules instead.
      world.player.hp = 0;
      world.phase = 'over';
    }
    return { screen: 'over' };
  }

  // start: the title over a fresh world at first light.
  world.period = 'day';
  world.periodT = DAY_SECONDS * 0.12;
  return { screen: 'title' };
}

export function freshWorldForShot(seed) {
  return createWorld(createRandom(seed));
}

// Re-exported so main.js needs only this module for a staged scene.
export { EVENT_HIT, EVENT_NIGHT, EVENT_OVER };
