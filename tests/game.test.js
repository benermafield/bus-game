import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { MAPS, LOCATION_TYPES, buildRoads } from '../js/maps.js';
import { CONFIG } from '../js/config.js';
import { upVector, tiltFrom, tiltToSteer } from '../js/tilt.js';
import { botSteer, seeded } from './bot.js';

const STILL = { x: 0, y: 0 };
const quiet = { ...CONFIG, startingPeople: 0, spawnEveryStart: 1e9, spawnEveryEnd: 1e9 };
const newGame = (config = quiet) => new Game(MAPS.town, { config, random: seeded(1) });
const run = (game, seconds, steer = STILL) => {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) game.update(1 / 60, steer);
};
const person = (from, to, timeLeft = 30) => ({ id: 1, from, to, slot: 0, patience: 30, timeLeft });
function placeAt(game, id) {
  const node = game.roads.nodes[id];
  const edge = node.edges[0];
  Object.assign(game.bus, { edge, along: edge.a === node ? 0 : edge.length, speed: 0, x: node.x, y: node.y });
}

for (const [id, map] of Object.entries(MAPS)) {
  test(`map "${id}" is fully connected and uses known locations`, () => {
    const { nodes } = buildRoads(map);
    const seen = new Set([nodes[map.start]]);
    for (const node of seen) for (const e of node.edges) seen.add(e.a).add(e.b);
    assert.equal(seen.size, Object.keys(nodes).length);
    for (const loc of Object.keys(map.locations)) assert.ok(LOCATION_TYPES[loc], loc);
  });
}

test('picks someone up, carries them and scores the drop-off', () => {
  const game = newGame();
  placeAt(game, 'library');
  game.waiting.library.push(person('library', 'school', 5));
  run(game, 0.5);
  assert.equal(game.onboard.length, 1);
  assert.ok(game.onboard[0].timeLeft > 30, 'gets fresh patience on boarding');
  assert.deepEqual(game.onboardByDestination().map((g) => [g.to, g.count]), [['school', 1]]);
  placeAt(game, 'school');
  run(game, 0.5);
  assert.equal(game.onboard.length, 0);
  assert.equal(game.score, CONFIG.pointsDelivered);
});

test('waiting too long costs points, at the stop and on the bus', () => {
  const game = newGame();
  game.waiting.shop.push(person('shop', 'gym', 1));
  game.onboard.push(person('park', 'gym', 1));
  run(game, 1.1);
  assert.equal(game.score, CONFIG.pointsMissedStop + CONFIG.pointsMissedRide);
  assert.equal(game.missed, 2);
  assert.equal(game.waiting.shop.length + game.onboard.length, 0);
});

test('drives along roads, stops at corners, and turns when steered', () => {
  const game = newGame();
  placeAt(game, 'library');
  run(game, 3, { x: 0, y: 1 });
  assert.deepEqual([game.bus.x, game.bus.y], [92, 205]);
  run(game, 0.3, { x: 1, y: 0 });
  assert.ok(game.bus.x > 100 && game.bus.y === 205);
});

test('a diagonal tilt goes round a bend without stopping', () => {
  const game = newGame();
  placeAt(game, 'library');
  run(game, 1.4, { x: 0.7, y: 0.7 });
  assert.equal(game.bus.y, 205);
  assert.ok(game.bus.x > 120);
});

test('turning slightly early or late still makes the junction', () => {
  for (const offset of [-25, 25]) {
    const game = newGame();
    const { nodes, edges } = game.roads;
    const from = offset < 0 ? 'crossTop' : 'parkFork';
    const to = offset < 0 ? 'parkFork' : 'gymFork';
    const edge = edges.find((e) => e.a === nodes[from] && e.b === nodes[to]);
    Object.assign(game.bus, { edge, along: offset < 0 ? edge.length + offset : offset, speed: 165 });
    run(game, 1.2, { x: 0, y: -1 });
    assert.deepEqual([game.bus.x, game.bus.y], [222, 64]);
  }
});

test('whole shifts are playable and get neither trivial nor hopeless', () => {
  const average = (skill) => {
    let delivered = 0;
    let missed = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const game = new Game(MAPS.town, { random: seeded(seed) });
      while (!game.over) {
        const s = botSteer(game);
        game.update(1 / 60, { x: s.x * skill, y: s.y * skill });
      }
      assert.equal(game.score, game.delivered * CONFIG.pointsDelivered + game.missed * CONFIG.pointsMissedStop);
      delivered += game.delivered / 12;
      missed += game.missed / 12;
    }
    console.log(`bot at ${skill * 100}% speed: ${delivered.toFixed(1)} delivered, ${missed.toFixed(1)} missed`);
    return { delivered, missed };
  };
  const perfect = average(1);
  const casual = average(0.5);
  assert.ok(casual.delivered > 25);
  assert.ok(casual.missed > 3);
  assert.ok(perfect.delivered > casual.delivered);
});

test('tilt is measured from however the phone was being held', () => {
  const near = (v, x, y) => assert.ok(Math.hypot(v.x - x, v.y - y) < 0.6, JSON.stringify(v));
  const flat = upVector(0, 0);
  near(tiltFrom(flat, flat), 0, 0);
  near(tiltFrom(flat, upVector(0, 10)), 10, 0); // right edge down
  near(tiltFrom(flat, upVector(10, 0)), 0, 10); // top edge up, so towards the bottom
  const held = upVector(50, 0);
  near(tiltFrom(held, upVector(60, 0)), 0, 10);
  near(tiltFrom(held, upVector(40, 0)), 0, -10);
  // Through upright, where raw gamma flips sign, movement stays continuous.
  const upright = upVector(88, 0);
  near(tiltFrom(upright, upVector(98, 0)), 0, 10);
  // Turned 90 degrees anticlockwise: device right is now the top of the screen.
  near(tiltFrom(flat, upVector(0, 10), 90), 0, -10);
});

test('small tilts are ignored and large ones are capped', () => {
  assert.deepEqual(tiltToSteer({ x: 2, y: 0 }, 3, 17), STILL);
  assert.deepEqual(tiltToSteer({ x: 40, y: 0 }, 3, 17), { x: 1, y: 0 });
});
