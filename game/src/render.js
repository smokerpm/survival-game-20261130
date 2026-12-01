// Emberfall — every pixel: the clearing, its trees and pond, the campfire,
// the player and the wolves, the day-night light, and the HUD. The canvas
// holds one fixed 1280x720 field, scaled to the window; the game draws at
// that size whatever the screen, so a screenshot is always the same frame.

import {
  AXE, DAY_SECONDS, FIELD, FIRE, FONT, DISPLAY_FONT, GATHER,
  MAX_HP, MAX_HUNGER, NIGHT_SECONDS, PALETTE, PLAYER_RADIUS,
  RECIPES, WOLF,
} from './config.js';
import { daylight, FIRE_SPOT, PHASE_OVER, PHASE_PLAY, POND } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STARS = (() => {
  const random = createRandom(20261130);
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height * 0.55, r: 0.6 + random() * 1.4, tw: random() * 6.28 });
  }
  return stars;
})();

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = FIELD.width;
  light.height = FIELD.height;
  const lctx = light.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(x, y, w, h, ratio, fill, back) {
    ctx.fillStyle = back;
    roundRect(x, y, w, h, h / 2);
    ctx.fill();
    if (ratio > 0) {
      ctx.fillStyle = fill;
      roundRect(x + 2, y + 2, Math.max(4, (w - 4) * Math.min(1, ratio)), h - 4, (h - 4) / 2);
      ctx.fill();
    }
  }

  function drawGround(world) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown patches and speckles, seeded with the world.
    for (const g of world.grass) {
      ctx.fillStyle = (g.x * 7 + g.y * 13) % 3 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(g.x, g.y, 3, 2);
    }
    ctx.globalAlpha = 1;
    for (const f of world.flowers) {
      const color = PALETTE.flower[Math.floor((f.x + f.y) % PALETTE.flower.length)];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    // A worn dirt ring around the campfire.
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(FIRE_SPOT.x, FIRE_SPOT.y, 120, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.dirtDark;
    ctx.beginPath();
    ctx.ellipse(FIRE_SPOT.x, FIRE_SPOT.y, 96, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPond(world);
  }

  function drawPond(world) {
    const t = world.time;
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, POND.r + 6, POND.r * 0.72 + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, POND.r, POND.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shimmer lines drifting across the water.
    ctx.strokeStyle = PALETTE.pondShine;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const yy = POND.y - 30 + i * 26 + Math.sin(t * 0.7 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(POND.x - 52 + i * 8, yy);
      ctx.quadraticCurveTo(POND.x, yy - 6, POND.x + 52 - i * 8, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Reeds at the pond's edge.
    ctx.strokeStyle = '#3e7d32';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i += 1) {
      const a = -0.4 + i * 0.28;
      const x = POND.x + Math.cos(a) * (POND.r - 4);
      const y = POND.y + Math.sin(a) * (POND.r * 0.72 - 4) + 8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 3, y - 18, x + 7, y - 26);
      ctx.stroke();
    }
  }

  function drawTree(node, world) {
    const sway = Math.sin(world.time * 0.9 + node.sway) * 2;
    const x = node.x;
    const y = node.y;
    if (node.hits <= 0) {
      // A stump where the tree stood.
      ctx.fillStyle = PALETTE.treeTrunkDark;
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a08050';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 8, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5, y - 26, 10, 30);
    ctx.fillStyle = PALETTE.treeTrunkDark;
    ctx.fillRect(x + 2, y - 26, 3, 30);
    const layers = [
      { dx: 0, dy: -58, r: 30, c: PALETTE.treeLeafDark },
      { dx: -20, dy: -40, r: 24, c: PALETTE.treeLeaf },
      { dx: 20, dy: -40, r: 24, c: PALETTE.treeLeaf },
      { dx: 0, dy: -34, r: 26, c: PALETTE.treeLeafLight },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.c;
      ctx.beginPath();
      ctx.arc(x + layer.dx + sway, y + layer.dy, layer.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hit flash while being chopped.
    const player = world.player;
    if (player.gatherTarget === node) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y - 40, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(node) {
    const x = node.x;
    const y = node.y;
    if (node.hits <= 0) {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 8, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 8);
    ctx.lineTo(x - 14, y - 22);
    ctx.lineTo(x + 10, y - 26);
    ctx.lineTo(x + 26, y + 2);
    ctx.lineTo(x + 14, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockLight;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 22);
    ctx.lineTo(x + 10, y - 26);
    ctx.lineTo(x + 4, y - 6);
    ctx.lineTo(x - 10, y - 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(node) {
    const x = node.x;
    const y = node.y;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 6, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.bushLeaf;
    for (const [dx, dy, r] of [[-12, -4, 13], [10, -6, 14], [0, -12, 15]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (node.hits > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (const [dx, dy] of [[-10, -8], [6, -14], [12, -2], [-2, -4]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawMushroom(node) {
    const x = node.x;
    const y = node.y;
    if (node.hits <= 0) return;
    ctx.fillStyle = PALETTE.mushroomStem;
    ctx.fillRect(x - 3, y - 6, 6, 8);
    ctx.fillStyle = PALETTE.mushroomCap;
    ctx.beginPath();
    ctx.arc(x, y - 6, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - 3, y - 10, 1.6, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 12, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFire(world) {
    const t = world.time;
    const lit = world.fireLit;
    const x = FIRE_SPOT.x;
    const y = FIRE_SPOT.y;
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 30, y + Math.sin(a) * 22, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 8);
    ctx.lineTo(x + 16, y - 8);
    ctx.moveTo(x + 16, y + 8);
    ctx.lineTo(x - 16, y - 8);
    ctx.stroke();
    if (!lit) {
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const flick = Math.sin(t * 9) * 2 + Math.sin(t * 23) * 1.2;
    const h = 34 + flick;
    // Flame: three stacked teardrops.
    for (const [scale, color] of [[1, PALETTE.fireEdge], [0.66, PALETTE.fireMid], [0.36, PALETTE.fireCore]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - 13 * scale, y);
      ctx.quadraticCurveTo(x - 9 * scale, y - h * scale * 0.7, x + Math.sin(t * 7) * 3, y - h * scale);
      ctx.quadraticCurveTo(x + 9 * scale, y - h * scale * 0.7, x + 13 * scale, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWall(wall) {
    const x = wall.x;
    const y = wall.y;
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x - 20, y + 8, 40, 6);
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(x - 21, y - 22, 42, 34);
    ctx.fillStyle = '#a08050';
    ctx.fillRect(x - 21, y - 22, 42, 8);
    ctx.fillRect(x - 21, y - 8, 42, 8);
    ctx.fillRect(x - 21, y + 6, 42, 6);
    ctx.strokeStyle = '#6e5334';
    ctx.lineWidth = 2;
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y - 22);
      ctx.lineTo(x + dx, y + 12);
      ctx.stroke();
    }
  }

  function drawTorch(torch, world) {
    const x = torch.x;
    const y = torch.y;
    const flick = Math.sin(world.time * 11 + torch.flicker) * 2;
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y - 12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 12);
    ctx.quadraticCurveTo(x, y - 26 - flick, x + 6, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(x, y - 14, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(world) {
    const p = world.player;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    const x = p.x;
    const y = p.y + bob * 0.4;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const hurt = p.hurtT > 0 && Math.floor(p.hurtT * 14) % 2 === 0;
    // Legs.
    const step = p.moving ? Math.sin(p.walkPhase) * 4 : 0;
    ctx.fillStyle = PALETTE.playerPants;
    ctx.fillRect(x - 8, y + 2 + step * 0.4, 6, 10);
    ctx.fillRect(x + 2, y + 2 - step * 0.4, 6, 10);
    // Coat.
    ctx.fillStyle = hurt ? '#ff8a7a' : PALETTE.playerCoat;
    roundRect(x - 13, y - 12, 26, 18, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerCoatDark;
    ctx.fillRect(x - 13, y - 2, 26, 4);
    // Head and hat.
    ctx.fillStyle = hurt ? '#ffb09a' : PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHat;
    ctx.beginPath();
    ctx.arc(x, y - 22, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 13, y - 24, 26, 4);
    // Axe, raised while swinging.
    const swing = p.swingT > 0 ? Math.sin((0.28 - p.swingT) / 0.28 * Math.PI) : 0;
    const ax = Math.cos(p.facing);
    const ay = Math.sin(p.facing);
    const hx = x + ax * 20 - ay * swing * 14;
    const hy = y - 6 + ay * 20 + ax * swing * 14;
    ctx.strokeStyle = PALETTE.axeHandle;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + ax * 10, y - 6 + ay * 10);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = PALETTE.axeHead;
    ctx.beginPath();
    ctx.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx.fill();
    // Gather progress ring over the node being worked.
    if (p.gatherTarget && p.gatherT > 0) {
      const node = p.gatherTarget;
      const spec = GATHER[node.kind];
      const ratio = p.gatherT / spec.time;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 44, 12, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWolf(wolf, world) {
    const x = wolf.x;
    const y = wolf.y;
    const run = wolf.state === 'chase' ? Math.sin(wolf.stepPhase) * 3 : 0;
    const facing = wolf.facing;
    const dir = Math.cos(facing) >= 0 ? 1 : -1;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const flash = wolf.hurtT > 0;
    // Tail.
    ctx.strokeStyle = flash ? '#c9c9d4' : PALETTE.wolfFurDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - dir * 18, y - 2);
    ctx.quadraticCurveTo(x - dir * 28, y - 8, x - dir * 26, y - 14 + run);
    ctx.stroke();
    // Body.
    ctx.fillStyle = flash ? '#c9c9d4' : PALETTE.wolfFur;
    ctx.beginPath();
    ctx.ellipse(x, y, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = flash ? '#c9c9d4' : PALETTE.wolfFurDark;
    ctx.lineWidth = 4;
    for (const [lx, off] of [[-12, run], [-4, -run], [6, run], [13, -run]]) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y + 6);
      ctx.lineTo(x + lx + off, y + 13);
      ctx.stroke();
    }
    // Head with ears and snout.
    const hx = x + dir * 20;
    ctx.fillStyle = flash ? '#c9c9d4' : PALETTE.wolfFur;
    ctx.beginPath();
    ctx.arc(hx, y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, y - 10);
    ctx.lineTo(hx - 3, y - 18);
    ctx.lineTo(hx, y - 10);
    ctx.moveTo(hx + 3, y - 11);
    ctx.lineTo(hx + 6, y - 18);
    ctx.lineTo(hx + 8, y - 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfBelly;
    ctx.beginPath();
    ctx.ellipse(hx + dir * 7, y - 2, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes glow at night; red while hunting.
    const night = daylight(world) < 0.4;
    const eyeColor = wolf.state === 'chase' ? PALETTE.wolfEyeAngry : PALETTE.wolfEye;
    ctx.fillStyle = night ? eyeColor : '#1c1c22';
    ctx.beginPath();
    ctx.arc(hx + dir * 3, y - 6, night ? 2.6 : 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (night) {
      ctx.fillStyle = eyeColor;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(hx + dir * 3, y - 6, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Health pips over a hurt wolf.
    if (wolf.hp < wolf.maxHp) {
      bar(x - 16, y - 30, 32, 5, wolf.hp / wolf.maxHp, '#ff4b2e', PALETTE.barBack);
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.min(1, f.ttl / 0.4);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1.1 - f.ttl) * 22);
    }
    ctx.globalAlpha = 1;
  }

  /** The night itself: a dark veil with holes of warm light. */
  function drawLighting(world) {
    const dark = 1 - daylight(world);
    if (dark <= 0.02) return;
    lctx.clearRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8, 12, 38, ${0.72 * dark})`;
    lctx.fillRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    if (world.fireLit) holes.push({ x: FIRE_SPOT.x, y: FIRE_SPOT.y, r: 230 });
    for (const t of world.torches) holes.push({ x: t.x, y: t.y, r: 120 });
    holes.push({ x: world.player.x, y: world.player.y, r: 120 });
    for (const h of holes) {
      const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(light, 0, 0);
    // Warm halos where the light is.
    ctx.globalCompositeOperation = 'lighter';
    for (const h of holes.slice(0, world.fireLit ? 1 : 0)) {
      const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
      g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Stars and the moon ride above the veil.
    if (dark > 0.5) {
      for (const s of STARS) {
        ctx.globalAlpha = (0.35 + 0.4 * Math.abs(Math.sin(world.time * 0.8 + s.tw))) * dark;
        ctx.fillStyle = '#e8ecff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = dark;
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.arc(1160, 132, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9cede';
      ctx.beginPath();
      ctx.arc(1152, 126, 6, 0, Math.PI * 2);
      ctx.arc(1168, 138, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawSunDial(world) {
    const x = 640;
    const y = 46;
    const r = 26;
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI, 0);
    ctx.stroke();
    const total = world.period === 'day' ? DAY_SECONDS : NIGHT_SECONDS;
    const frac = world.periodT / total;
    const angle = Math.PI + frac * Math.PI;
    const cx = x + Math.cos(angle) * r;
    const cy = y + Math.sin(angle) * r * 0.9;
    if (world.period === 'day') {
      ctx.fillStyle = PALETTE.sun;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.sunCore;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHUD(world) {
    const p = world.player;
    // Top-left cluster: day, health, hunger, fire.
    ctx.fillStyle = PALETTE.panel;
    roundRect(16, 14, 300, 118, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${world.day} — ${world.period === 'day' ? 'Daylight' : 'Night'}`, 30, 38);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    const periodTotal = world.period === 'day' ? DAY_SECONDS : NIGHT_SECONDS;
    const left = Math.max(0, Math.ceil(periodTotal - world.periodT));
    ctx.fillText(world.period === 'day' ? `${left}s until night` : `${left}s until dawn`, 30, 58);
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('HP', 30, 84);
    const hpColor = p.hp > 55 ? PALETTE.hpFull : p.hp > 25 ? PALETTE.hpMid : PALETTE.hpLow;
    bar(104, 72, 120, 14, p.hp / MAX_HP, hpColor, PALETTE.hpEmpty);
    ctx.fillText(`${Math.ceil(p.hp)}`, 232, 84);
    ctx.fillText('HUNGER', 30, 108);
    bar(104, 96, 120, 14, p.hunger / MAX_HUNGER, PALETTE.hungerFull, PALETTE.hungerEmpty);
    ctx.fillText(`${Math.ceil(p.hunger)}`, 232, 108);
    ctx.fillText('FIRE', 30, 128);
    bar(104, 116, 120, 10, world.fireLit ? world.fireFuel / FIRE.max : 0, PALETTE.fireFull, PALETTE.fireEmpty);
    ctx.fillText(world.fireLit ? `${Math.ceil(world.fireFuel)}s` : 'OUT', 232, 126);

    // Sun/moon dial, top centre.
    drawSunDial(world);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(world.period === 'day' ? 'DAY' : 'NIGHT', 640, 92);

    // Objective line, top right.
    ctx.fillStyle = PALETTE.panel;
    roundRect(920, 14, 344, 64, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillText('Survive the long night', 1092, 38);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Nights survived: ${world.nightsSurvived} / ${3}   •   Wolves down: ${world.kills}`, 1092, 60);

    // Inventory bar, bottom centre.
    const inv = world.inventory;
    const slots = [
      { key: 'wood', label: 'Wood', color: '#a08050', icon: '🪵' },
      { key: 'stone', label: 'Stone', color: '#b9bec4', icon: '🪨' },
      { key: 'berry', label: 'Berries', color: '#d63c4e', icon: '●' },
      { key: 'mushroom', label: 'Shrooms', color: '#d94f3d', icon: '▲' },
      { key: 'meat', label: 'Meat', color: '#e8a06a', icon: '◆' },
    ];
    const bw = 74;
    const bx = 640 - (slots.length * bw) / 2;
    const by = FIELD.height - 66;
    ctx.fillStyle = PALETTE.panel;
    roundRect(bx - 8, by - 8, slots.length * bw + 16, 62, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.textAlign = 'center';
    slots.forEach((slot, i) => {
      const sx = bx + i * bw + bw / 2;
      ctx.fillStyle = slot.color;
      ctx.beginPath();
      ctx.arc(sx, by + 12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 15px ' + FONT;
      ctx.fillText(String(inv[slot.key]), sx, by + 34);
      ctx.font = '11px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(slot.label, sx, by + 48 - 6);
    });
    ctx.textAlign = 'left';

    // Build hints, bottom left.
    ctx.fillStyle = PALETTE.panel;
    roundRect(16, FIELD.height - 66, 330, 54, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('1 Wall (4 wood)   2 Torch (2 wood + 1 stone)', 28, FIELD.height - 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText('3 Feed fire (5 wood)   Q Eat   E Gather   Space Attack', 28, FIELD.height - 24);

    // Context prompt near the player, clamped inside the field.
    const node = p.gatherTarget;
    if (node) {
      const verb = node.kind === 'tree' ? 'Chop the tree' : node.kind === 'rock' ? 'Mine the rock' : 'Pick';
      ctx.fillStyle = PALETTE.toast;
      const label = `Hold E — ${verb}  (${node.hits} left)`;
      ctx.font = 'bold 14px ' + FONT;
      const w = ctx.measureText(label).width + 24;
      const cx = Math.max(w / 2 + 8, Math.min(FIELD.width - w / 2 - 8, p.x));
      roundRect(cx - w / 2, p.y - 78, w, 28, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, p.y - 59);
      ctx.textAlign = 'left';
    } else if (nearFireHint(world)) {
      ctx.fillStyle = PALETTE.toast;
      const label = world.fireLit ? 'Press 3 — Feed the fire (5 wood)' : 'Press 3 — Relight the fire (1 wood)';
      ctx.font = 'bold 14px ' + FONT;
      const w = ctx.measureText(label).width + 24;
      const cx = Math.max(w / 2 + 8, Math.min(FIELD.width - w / 2 - 8, p.x));
      roundRect(cx - w / 2, p.y - 78, w, 28, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, p.y - 59);
      ctx.textAlign = 'left';
    }

    // Toasts, bottom centre above the inventory.
    ctx.textAlign = 'center';
    world.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.ttl);
      ctx.fillStyle = PALETTE.toast;
      const w = ctx.measureText(t.text).width + 28;
      const ty = FIELD.height - 96 - i * 34;
      roundRect(640 - w / 2, ty - 20, w, 28, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 14px ' + FONT;
      ctx.fillText(t.text, 640, ty);
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function nearFireHint(world) {
    return Math.hypot(world.player.x - FIRE_SPOT.x, world.player.y - FIRE_SPOT.y) < 110;
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = '92px ' + DISPLAY_FONT;
    ctx.fillText('EMBERFALL', 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('Survive the Long Night', 640, 296);
    ctx.font = '17px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Gather wood and stone. Feed the fire. Build walls and torches.', 640, 336);
    ctx.fillText('Eat berries to stay fed — and keep the wolves out of the light.', 640, 362);
    ctx.fillStyle = PALETTE.panel;
    roundRect(400, 392, 480, 108, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText('WASD / Arrows — Move      E — Gather      Space — Attack', 640, 424);
    ctx.fillText('1 Wall    2 Torch    3 Feed fire    Q Eat    P Pause', 640, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText('M — Mute', 640, 480);
    const blink = 0.55 + 0.45 * Math.sin(world.time * 3.2);
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Press SPACE or click to start', 640, 560);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawPaused(world) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '64px ' + DISPLAY_FONT;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P to keep playing', 640, 372);
    ctx.textAlign = 'left';
  }

  function drawOver(world) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = '72px ' + DISPLAY_FONT;
    ctx.fillText(world.won ? 'THE LONG NIGHT ENDS' : 'YOU DID NOT SURVIVE', 640, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(
      world.won
        ? `You survived ${world.nightsSurvived} nights — the dawn is yours.`
        : `The night took you on day ${world.day}.`,
      640, 312,
    );
    ctx.font = '18px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(
      `Nights survived: ${world.nightsSurvived}   •   Wolves down: ${world.kills}   •   Gathered: ${world.gathered}   •   Built: ${world.built}`,
      640, 352,
    );
    const blink = 0.55 + 0.45 * Math.sin(world.time * 3.2);
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('Press ENTER to play again', 640, 420);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, PALETTE.vignette);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  /** Paint the world and the screen over it. */
  function draw(world, screen) {
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawGround(world);
    // Depth order: everything standing on the field, sorted by its feet.
    const standing = [];
    for (const node of world.nodes) standing.push({ y: node.y, draw: () => drawNode(node, world) });
    for (const wall of world.walls) standing.push({ y: wall.y + 12, draw: () => drawWall(wall) });
    for (const torch of world.torches) standing.push({ y: torch.y + 8, draw: () => drawTorch(torch, world) });
    standing.push({ y: FIRE_SPOT.y + 10, draw: () => drawFire(world) });
    for (const wolf of world.wolves) standing.push({ y: wolf.y + 12, draw: () => drawWolf(wolf, world) });
    standing.push({ y: world.player.y + 12, draw: () => drawPlayer(world) });
    standing.sort((a, b) => a.y - b.y);
    for (const item of standing) item.draw();
    drawParticles(world);
    drawLighting(world);
    drawVignette();
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
    } else if (screen === SCREEN_PAUSED) {
      drawHUD(world);
      drawPaused(world);
    } else if (screen === SCREEN_OVER) {
      drawHUD(world);
      drawOver(world);
    } else {
      drawHUD(world);
    }
  }

  function drawNode(node, world) {
    if (node.kind === 'tree') drawTree(node, world);
    else if (node.kind === 'rock') drawRock(node);
    else if (node.kind === 'bush') drawBush(node);
    else drawMushroom(node);
  }

  return { draw, fit };
}
