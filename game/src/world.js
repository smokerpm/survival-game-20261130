// Emberfall — the world: one fixed field with a campfire at its heart.
// The player gathers wood, stone and food, feeds the fire, builds walls and
// torches, and holds off the wolves that come with the night. Pure logic:
// no DOM here, so the same file runs in the browser and in the tests.
//
// The day is DAY_SECONDS of light and NIGHT_SECONDS of dark; surviving a
// night counts toward NIGHTS_TO_WIN. Hunger drains always; at zero, health
// drains instead. The fire burns fuel faster at night; a dead fire leaves
// the player in the dark, and the wolves lose their fear of it.

import {
  AXE, DAY_SECONDS, FIELD, FIRE, FOOD, GATHER, INTERACT_RANGE, MAX_HP,
  MAX_HUNGER, HUNGER_DRAIN, STARVE_DRAIN, FED_REGEN, NIGHTS_TO_WIN,
  NIGHT_SECONDS, PLAYER_RADIUS, RECIPES, STEP, WALK_SPEED, WOLF,
  WOLVES_PER_NIGHT, WORLD_COUNT,
} from './config.js';
import { randomInt, randomPoint } from './random.js';

export const EVENT_GATHER = 1 << 0;
export const EVENT_CHOP = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_WOLF_DOWN = 1 << 3;
export const EVENT_NIGHT = 1 << 4;
export const EVENT_DAY = 1 << 5;
export const EVENT_OVER = 1 << 6;
export const EVENT_WIN = 1 << 7;
export const EVENT_BUILD = 1 << 8;
export const EVENT_EAT = 1 << 9;
export const EVENT_FIRE_OUT = 1 << 10;

export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

/** The campfire's fixed spot, the heart of the clearing. */
export const FIRE_SPOT = { x: 640, y: 360 };

/** The pond, a circle the player and wolves cannot cross. */
export const POND = { x: 990, y: 150, r: 92 };

const NODE_RADIUS = { tree: 26, rock: 24, bush: 22, mushroom: 14 };
const NODE_HITS = { tree: 3, rock: 3, bush: 1, mushroom: 1 };

/** An empty inventory. */
function emptyInventory() {
  return { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0 };
}

/** Scatter a node kind across the field, clear of the fire and the pond. */
function scatterNodes(random, kind, count) {
  const nodes = [];
  let tries = 0;
  while (nodes.length < count && tries < count * 40) {
    tries += 1;
    const at = randomPoint(random, 50, 50, FIELD.width - 100, FIELD.height - 100, 0);
    const clearOfFire = Math.hypot(at.x - FIRE_SPOT.x, at.y - FIRE_SPOT.y) > 150;
    const clearOfPond = Math.hypot(at.x - POND.x, at.y - POND.y) > POND.r + 40;
    const clearOfNodes = nodes.every((n) => Math.hypot(at.x - n.x, at.y - n.y) > 84);
    if (!clearOfFire || !clearOfPond || !clearOfNodes) continue;
    nodes.push({ kind, x: at.x, y: at.y, hits: NODE_HITS[kind], maxHits: NODE_HITS[kind], sway: random() * Math.PI * 2 });
  }
  return nodes;
}

/** A fresh world from a seeded random. */
export function createWorld(random) {
  const nodes = [
    ...scatterNodes(random, 'tree', WORLD_COUNT.trees),
    ...scatterNodes(random, 'rock', WORLD_COUNT.rocks),
    ...scatterNodes(random, 'bush', WORLD_COUNT.bushes),
    ...scatterNodes(random, 'mushroom', WORLD_COUNT.mushrooms),
  ];
  const flowers = [];
  for (let i = 0; i < WORLD_COUNT.flowers; i += 1) {
    flowers.push(randomPoint(random, 30, 30, FIELD.width - 60, FIELD.height - 60, 0));
  }
  const grass = [];
  for (let i = 0; i < WORLD_COUNT.grass; i += 1) {
    grass.push(randomPoint(random, 10, 10, FIELD.width - 20, FIELD.height - 20, 0));
  }
  return {
    random,
    phase: PHASE_PLAY,
    won: false,
    day: 1,
    period: 'day',
    periodT: 0,
    time: 0,
    fireFuel: FIRE.start,
    fireLit: true,
    player: {
      x: FIRE_SPOT.x, y: FIRE_SPOT.y + 90, facing: -Math.PI / 2, moving: false,
      hp: MAX_HP, hunger: MAX_HUNGER, swingT: 0, swingCooldown: 0,
      gatherT: 0, gatherTarget: null, chopBeat: -1, hurtT: 0, walkPhase: 0,
    },
    inventory: emptyInventory(),
    nodes,
    flowers,
    grass,
    walls: [],
    torches: [],
    wolves: [],
    particles: [],
    floaters: [],
    toasts: [],
    nightsSurvived: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    wolvesSpawnedTonight: 0,
    stats: { chopped: 0, mined: 0, picked: 0 },
  };
}

/** Daylight, 1 at noon and 0 at midnight, eased through dawn and dusk. */
export function daylight(world) {
  if (world.period === 'day') {
    const t = world.periodT / DAY_SECONDS;
    if (t < 0.08) return 0.25 + (t / 0.08) * 0.75;
    if (t > 0.9) return 1 - ((t - 0.9) / 0.1) * 0.55;
    return 1;
  }
  const t = world.periodT / NIGHT_SECONDS;
  if (t < 0.08) return 0.45 - (t / 0.08) * 0.45;
  if (t > 0.92) return (t - 0.92) / 0.08 * 0.25;
  return 0;
}

/** A short message at the bottom of the screen. */
function toast(world, text) {
  world.toasts.push({ text, ttl: 3.6 });
  if (world.toasts.length > 3) world.toasts.shift();
}

/** A floating "+2 wood" label above a point. */
function floater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, ttl: 1.1, max: 1.1 });
  if (world.floaters.length > 24) world.floaters.shift();
}

/** A burst of particles (chips, sparks, embers). */
function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 30,
      life: 0.45 + world.random() * 0.35, max: 0.8, color, size: 2 + world.random() * 3,
    });
  }
  if (world.particles.length > 260) world.particles.splice(0, world.particles.length - 260);
}

/** The nearest living node within range of a point, or null. */
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y) - NODE_RADIUS[node.kind];
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Is the player close enough to the fire to feed it? */
export function nearFire(world) {
  return Math.hypot(world.player.x - FIRE_SPOT.x, world.player.y - FIRE_SPOT.y) < 110;
}

/** Spawn one wolf at the field's edge, away from the player. */
export function spawnWolf(world, x, y) {
  const at = { x, y };
  if (at.x === undefined) {
    const side = randomInt(world.random, 0, 3);
    if (side === 0) { at.x = 30; at.y = 40 + world.random() * (FIELD.height - 80); }
    if (side === 1) { at.x = FIELD.width - 30; at.y = 40 + world.random() * (FIELD.height - 80); }
    if (side === 2) { at.y = 30; at.x = 40 + world.random() * (FIELD.width - 80); }
    if (side === 3) { at.y = FIELD.height - 30; at.x = 40 + world.random() * (FIELD.width - 80); }
  }
  world.wolves.push({
    x: at.x, y: at.y, hp: WOLF.hp, maxHp: WOLF.hp,
    state: 'stalk', attackT: 0, hurtT: 0, facing: 0, stepPhase: world.random() * 6,
  });
  world.wolvesSpawnedTonight += 1;
  return world.wolves[world.wolves.length - 1];
}

/** Push a circle out of nodes, walls, the pond and the field's edge. */
function collide(world, body, radius) {
  for (const node of world.nodes) {
    if (node.kind === 'bush' || node.kind === 'mushroom') continue;
    if (node.hits <= 0) continue;
    pushOut(body, radius, node.x, node.y, NODE_RADIUS[node.kind] * 0.8);
  }
  for (const wall of world.walls) pushOut(body, radius, wall.x, wall.y, 24);
  pushOut(body, radius, POND.x, POND.y, POND.r);
  pushOut(body, radius, FIRE_SPOT.x, FIRE_SPOT.y, 26);
  body.x = Math.max(radius + 4, Math.min(FIELD.width - radius - 4, body.x));
  body.y = Math.max(radius + 4, Math.min(FIELD.height - radius - 4, body.y));
}

function pushOut(body, radius, cx, cy, cr) {
  const dx = body.x - cx;
  const dy = body.y - cy;
  const d = Math.hypot(dx, dy);
  const min = radius + cr;
  if (d > 0 && d < min) {
    body.x = cx + (dx / d) * min;
    body.y = cy + (dy / d) * min;
  } else if (d === 0) {
    body.x = cx + min;
  }
}

/** A wolf attack lands on the player. */
function wolfBite(world, wolf) {
  const player = world.player;
  player.hp = Math.max(0, player.hp - WOLF.damage);
  player.hurtT = 0.45;
  burst(world, player.x, player.y, '#ff4b2e', 8, 120);
  floater(world, player.x, player.y - 26, `-${WOLF.damage}`, '#ff6b5e');
  if (player.hp <= 0) {
    world.phase = PHASE_OVER;
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}

/** The axe swing hits every wolf in front of the player. */
function axeSwing(world) {
  const player = world.player;
  let events = 0;
  let hitAny = false;
  for (const wolf of world.wolves) {
    if (wolf.hp <= 0) continue;
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > AXE.range + 14) continue;
    const angle = Math.atan2(dy, dx);
    let diff = Math.abs(angle - player.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > AXE.arc) continue;
    hitAny = true;
    wolf.hp -= AXE.damage;
    wolf.hurtT = 0.3;
    const kb = 90;
    wolf.x += (dx / (d || 1)) * kb * 0.3;
    wolf.y += (dy / (d || 1)) * kb * 0.3;
    burst(world, wolf.x, wolf.y, '#ffe9a3', 10, 160);
    floater(world, wolf.x, wolf.y - 24, `-${AXE.damage}`, '#ffe9a3');
    if (wolf.hp <= 0) {
      wolf.state = 'dead';
      world.kills += 1;
      world.inventory.meat += WOLF.dropMeat;
      floater(world, wolf.x, wolf.y - 44, `+${WOLF.dropMeat} meat`, '#ffb347');
      burst(world, wolf.x, wolf.y, '#8d8d9c', 14, 130);
      events |= EVENT_WOLF_DOWN;
    }
  }
  if (hitAny) events |= EVENT_CHOP;
  return events;
}

/** One step of the world. `intent` carries the player's input for this step. */
export function stepWorld(world, intent, dt = STEP) {
  if (world.phase !== PHASE_PLAY) return 0;
  const player = world.player;
  let events = 0;
  world.time += dt;

  // --- The clock: day into night, night into a new day. ---
  world.periodT += dt;
  if (world.period === 'day' && world.periodT >= DAY_SECONDS) {
    world.period = 'night';
    world.periodT = 0;
    const count = WOLVES_PER_NIGHT[Math.min(world.nightsSurvived, WOLVES_PER_NIGHT.length - 1)] + (world.nightsSurvived >= 3 ? world.nightsSurvived - 2 : 0);
    for (let i = 0; i < count; i += 1) spawnWolf(world);
    toast(world, `Night ${world.day} — the wolves are out. Stay by the fire!`);
    events |= EVENT_NIGHT;
  } else if (world.period === 'night' && world.periodT >= NIGHT_SECONDS) {
    world.period = 'day';
    world.periodT = 0;
    world.day += 1;
    world.nightsSurvived += 1;
    world.wolvesSpawnedTonight = 0;
    for (const wolf of world.wolves) wolf.state = 'flee';
    toast(world, `Dawn of day ${world.day} — you survived the night.`);
    events |= EVENT_DAY;
    if (!world.won && world.nightsSurvived >= NIGHTS_TO_WIN) {
      world.won = true;
      toast(world, 'You survived the long night!');
      events |= EVENT_WIN;
    }
  }

  // --- Hunger, starvation and recovery. ---
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - STARVE_DRAIN * dt);
    if (player.hp <= 0) {
      world.phase = PHASE_OVER;
      return events | EVENT_OVER;
    }
  } else if (player.hunger > 60 && player.hp < MAX_HP) {
    player.hp = Math.min(MAX_HP, player.hp + FED_REGEN * dt);
  }

  // --- The fire burns down; an unlit fire leaves the night dark. ---
  if (world.fireLit) {
    world.fireFuel -= (world.period === 'night' ? FIRE.nightDrain : FIRE.dayDrain) * dt;
    if (world.fireFuel <= 0) {
      world.fireFuel = 0;
      world.fireLit = false;
      toast(world, 'The fire has gone out! Feed it wood to relight it.');
      events |= EVENT_FIRE_OUT;
    }
  }

  // --- Movement. ---
  const speed = WALK_SPEED * (intent.sprint ? 1 : 1);
  const moving = intent.move.x !== 0 || intent.move.y !== 0;
  player.moving = moving;
  if (moving) {
    player.x += intent.move.x * speed * dt;
    player.y += intent.move.y * speed * dt;
    player.facing = Math.atan2(intent.move.y, intent.move.x);
    player.walkPhase += dt * 11;
  }
  collide(world, player, PLAYER_RADIUS);
  if (player.swingT > 0) player.swingT -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.hurtT > 0) player.hurtT -= dt;
  if (player.gatherTarget && (player.gatherTarget.hits <= 0 || Math.hypot(player.gatherTarget.x - player.x, player.gatherTarget.y - player.y) > INTERACT_RANGE + 30)) {
    player.gatherTarget = null;
    player.gatherT = 0;
  }

  // --- Gathering: hold E near a tree, rock, bush or mushroom. ---
  if (intent.gather) {
    const node = player.gatherTarget ?? nearestNode(world, player.x, player.y, INTERACT_RANGE);
    if (node) {
      if (player.gatherTarget !== node) {
        player.gatherTarget = node;
        player.gatherT = 0;
        player.chopBeat = -1;
      }
      const spec = GATHER[node.kind];
      player.gatherT += dt;
      player.facing = Math.atan2(node.y - player.y, node.x - player.x);
      const beat = Math.floor(player.gatherT / 0.18);
      if (beat !== player.chopBeat) {
        player.chopBeat = beat;
        events |= EVENT_CHOP;
      }
      if (player.gatherT >= spec.time) {
        player.gatherT = 0;
        node.hits -= 1;
        const got = spec.yield;
        world.inventory[spec.resource] += got;
        world.gathered += got;
        if (node.kind === 'tree') world.stats.chopped += 1;
        if (node.kind === 'rock') world.stats.mined += 1;
        if (node.kind === 'bush' || node.kind === 'mushroom') world.stats.picked += 1;
        burst(world, node.x, node.y - 10, node.kind === 'tree' ? '#7a5230' : node.kind === 'rock' ? '#b9bec4' : '#d63c4e', 8, 110);
        floater(world, node.x, node.y - 34, `+${got} ${spec.resource}`, '#fff6e8');
        events |= EVENT_GATHER;
        if (node.hits <= 0) {
          toast(world, node.kind === 'tree' ? 'Tree felled.' : node.kind === 'rock' ? 'Rock broken.' : 'Picked clean.');
        }
      }
    }
  } else {
    player.gatherTarget = null;
    player.gatherT = 0;
  }

  // --- Axe attack. ---
  if (intent.attack && player.swingCooldown <= 0) {
    player.swingCooldown = AXE.cooldown;
    player.swingT = 0.28;
    if (intent.aimX !== undefined && intent.aimY !== undefined) {
      player.facing = Math.atan2(intent.aimY - player.y, intent.aimX - player.x);
    }
    events |= axeSwing(world);
  }

  // --- Eating: the cheapest food first. ---
  if (intent.eat && player.hunger < MAX_HUNGER) {
    const inv = world.inventory;
    const order = [['mushroom', FOOD.mushroom], ['berry', FOOD.berry], ['meat', FOOD.meat]];
    for (const [key, restore] of order) {
      if (inv[key] > 0) {
        inv[key] -= 1;
        player.hunger = Math.min(MAX_HUNGER, player.hunger + restore);
        floater(world, player.x, player.y - 26, `+${restore} hunger`, '#ffb347');
        events |= EVENT_EAT;
        break;
      }
    }
  }

  // --- Building: a wall, a torch, or wood for the fire. ---
  if (intent.build === 'wall' && world.inventory.wood >= RECIPES.wall.wood) {
    const bx = player.x + Math.cos(player.facing) * 52;
    const by = player.y + Math.sin(player.facing) * 52;
    const blocked = Math.hypot(bx - FIRE_SPOT.x, by - FIRE_SPOT.y) < 60
      || Math.hypot(bx - POND.x, by - POND.y) < POND.r + 10
      || world.walls.some((w) => Math.hypot(w.x - bx, w.y - by) < 40)
      || bx < 30 || bx > FIELD.width - 30 || by < 30 || by > FIELD.height - 30;
    if (!blocked) {
      world.inventory.wood -= RECIPES.wall.wood;
      world.walls.push({ x: bx, y: by, hp: 60 });
      world.built += 1;
      burst(world, bx, by, '#a08050', 10, 100);
      events |= EVENT_BUILD;
    } else {
      toast(world, 'No room to build here.');
    }
  }
  if (intent.build === 'torch' && world.inventory.wood >= RECIPES.torch.wood && world.inventory.stone >= RECIPES.torch.stone) {
    world.inventory.wood -= RECIPES.torch.wood;
    world.inventory.stone -= RECIPES.torch.stone;
    world.torches.push({ x: player.x, y: player.y, flicker: world.random() * 6 });
    world.built += 1;
    events |= EVENT_BUILD;
  }
  if (intent.feed && nearFire(world)) {
    if (!world.fireLit) {
      if (world.inventory.wood >= 1) {
        world.inventory.wood -= 1;
        world.fireLit = true;
        world.fireFuel = Math.min(FIRE.max, FIRE.perWood);
        toast(world, 'The fire is lit again.');
        events |= EVENT_BUILD;
      } else {
        toast(world, 'You need wood to relight the fire.');
      }
    } else if (world.inventory.wood >= RECIPES.fire.wood) {
      world.inventory.wood -= RECIPES.fire.wood;
      world.fireFuel = Math.min(FIRE.max, world.fireFuel + RECIPES.fire.wood * FIRE.perWood);
      floater(world, FIRE_SPOT.x, FIRE_SPOT.y - 44, `Fire +${RECIPES.fire.wood * FIRE.perWood}s`, '#ffb347');
      events |= EVENT_BUILD;
    } else {
      toast(world, `Feeding the fire takes ${RECIPES.fire.wood} wood.`);
    }
  }

  // --- Wolves: stalk, chase, bite, or flee at dawn. ---
  for (const wolf of world.wolves) {
    if (wolf.hp <= 0) continue;
    if (wolf.hurtT > 0) wolf.hurtT -= dt;
    if (wolf.attackT > 0) wolf.attackT -= dt;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy);
    const fireDist = Math.hypot(wolf.x - FIRE_SPOT.x, wolf.y - FIRE_SPOT.y);
    const fireScares = world.fireLit && fireDist < WOLF.fireFearRange;
    if (world.period === 'day' || wolf.state === 'flee') {
      wolf.state = 'flee';
      const ex = wolf.x < FIELD.width / 2 ? -1 : 1;
      const ey = wolf.y < FIELD.height / 2 ? -1 : 1;
      wolf.x += ex * WOLF.speed * dt * 0.8;
      wolf.y += ey * WOLF.speed * dt * 0.8;
      wolf.facing = Math.atan2(ey, ex);
      if (wolf.x < -40 || wolf.x > FIELD.width + 40 || wolf.y < -40 || wolf.y > FIELD.height + 40) wolf.hp = 0;
      continue;
    }
    if (fireScares && dist > 90) {
      wolf.state = 'stalk';
      const away = Math.atan2(wolf.y - FIRE_SPOT.y, wolf.x - FIRE_SPOT.x);
      wolf.x += Math.cos(away) * WOLF.speed * 0.55 * dt;
      wolf.y += Math.sin(away) * WOLF.speed * 0.55 * dt;
      wolf.facing = away;
    } else if (dist < WOLF.senseRange) {
      wolf.state = 'chase';
      const sp = WOLF.speedNight;
      wolf.x += (dx / (dist || 1)) * sp * dt;
      wolf.y += (dy / (dist || 1)) * sp * dt;
      wolf.facing = Math.atan2(dy, dx);
      wolf.stepPhase += dt * 10;
      if (dist < WOLF.attackRange && wolf.attackT <= 0) {
        wolf.attackT = WOLF.attackCooldown;
        events |= wolfBite(world, wolf);
        if (world.phase !== PHASE_PLAY) return events;
      }
    } else {
      wolf.state = 'stalk';
      wolf.x += Math.cos(wolf.stepPhase * 0.4) * 26 * dt;
      wolf.y += Math.sin(wolf.stepPhase * 0.4) * 26 * dt;
    }
    collide(world, wolf, 14);
  }
  world.wolves = world.wolves.filter((w) => w.hp > 0);

  // --- Fire embers, drifting. ---
  if (world.fireLit && world.random() < 0.35) {
    world.particles.push({
      x: FIRE_SPOT.x + (world.random() - 0.5) * 22,
      y: FIRE_SPOT.y - 6,
      vx: (world.random() - 0.5) * 12, vy: -34 - world.random() * 30,
      life: 0.9 + world.random() * 0.7, max: 1.6,
      color: world.random() < 0.5 ? '#ffb347' : '#ff9a2f', size: 1.5 + world.random() * 2,
    });
  }

  // --- Particles, floaters and toasts age out. ---
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) f.ttl -= dt;
  world.floaters = world.floaters.filter((f) => f.ttl > 0);
  for (const t of world.toasts) t.ttl -= dt;
  world.toasts = world.toasts.filter((t) => t.ttl > 0);

  return events;
}

/** A still, readable summary of the run for the HUD and the game-over screen. */
export function summarize(world) {
  return {
    day: world.day,
    nightsSurvived: world.nightsSurvived,
    kills: world.kills,
    gathered: world.gathered,
    built: world.built,
    won: world.won,
  };
}
