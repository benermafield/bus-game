import { CONFIG } from './config.js';
import { buildRoads } from './maps.js';

const STEER_MIN = 0.38; // how well the tilt must line up with a road to drive along it
const TURN_ASSIST = 40; // how far from a junction an early or late turn still counts

// The rules of the game. Knows nothing about drawing, sound or sensors: feed it
// time and a steering vector, and read `events` to find out what happened.
export class Game {
  constructor(map, { config = CONFIG, random = Math.random } = {}) {
    this.map = map;
    this.config = config;
    this.random = random;
    this.roads = buildRoads(map);
    this.locationIds = Object.keys(map.locations);
    this.waiting = Object.fromEntries(this.locationIds.map((id) => [id, []]));
    this.onboard = [];
    this.events = [];
    this.score = 0;
    this.delivered = 0;
    this.missed = 0;
    this.timeLeft = config.shiftLength;
    this.over = false;
    this.nextPersonId = 1;
    this.spawnIn = config.spawnEveryStart;
    this.transferIn = 0;

    const node = this.roads.nodes[map.start];
    const edge = node.edges[0];
    this.bus = { edge, along: edge.a === node ? 0 : edge.length, speed: 0, x: node.x, y: node.y, dx: 1, dy: 0 };

    for (let i = 0; i < config.startingPeople; i++) this.spawnPerson();
  }

  update(dt, steer) {
    if (this.over) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.moveBus(dt, steer);
    this.ageEveryone(dt);
    this.transferPeople(dt);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawnPerson();
      const { spawnEveryStart: from, spawnEveryEnd: to, shiftLength } = this.config;
      this.spawnIn += to + (from - to) * (this.timeLeft / shiftLength);
    }
    if (this.timeLeft === 0) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }

  // --- Driving -----------------------------------------------------------

  // The bus runs along the road centre lines. `speed` is signed: positive is
  // from edge.a towards edge.b.
  moveBus(dt, steer) {
    const { bus, config } = this;
    const power = Math.min(1, Math.hypot(steer.x, steer.y));
    const dir = power > 0.01 ? { x: steer.x / Math.hypot(steer.x, steer.y), y: steer.y / Math.hypot(steer.x, steer.y) } : null;

    const target = dir ? this.targetSpeed(dir) * power * config.busMaxSpeed : 0;
    const speedingUp = Math.abs(target) > Math.abs(bus.speed) && target * bus.speed >= 0;
    const change = (speedingUp ? config.busAcceleration : config.busBraking) * dt;
    bus.speed += Math.max(-change, Math.min(change, target - bus.speed));

    let travel = bus.speed * dt;
    for (let hops = 0; travel !== 0 && hops < 8; hops++) {
      const { edge } = bus;
      const next = bus.along + travel;
      if (next >= 0 && next <= edge.length) {
        bus.along = next;
        break;
      }
      // Reached the end of this stretch: carry on along whichever road best
      // matches the steering, or stop here if none does.
      const node = next < 0 ? edge.a : edge.b;
      const left = next < 0 ? -next : next - edge.length;
      const exit = dir && this.bestExit(node, dir, edge, STEER_MIN);
      if (!exit) {
        bus.along = next < 0 ? 0 : edge.length;
        bus.speed = 0;
        break;
      }
      const forward = exit.edge.a === node;
      bus.edge = exit.edge;
      bus.along = forward ? 0 : exit.edge.length;
      bus.speed = Math.abs(bus.speed) * (forward ? 1 : -1);
      travel = forward ? left : -left;
    }

    const { edge } = bus;
    bus.x = edge.a.x + edge.dx * bus.along;
    bus.y = edge.a.y + edge.dy * bus.along;
    if (Math.abs(bus.speed) > 4) {
      const sign = Math.sign(bus.speed);
      bus.dx = edge.dx * sign;
      bus.dy = edge.dy * sign;
    }
  }

  // Signed fraction of full speed for this steering direction.
  targetSpeed(dir) {
    const { edge, along } = this.bus;
    const match = dir.x * edge.dx + dir.y * edge.dy;
    if (Math.abs(match) >= STEER_MIN) return Math.sign(match) * Math.min(1, Math.abs(match) * 1.3);

    // Steering across the road: if there is a turning nearby that way, head for it.
    let best = null;
    for (const [node, distance, sign] of [[edge.a, along, -1], [edge.b, edge.length - along, 1]]) {
      if (distance > TURN_ASSIST) continue;
      const exit = this.bestExit(node, dir, edge, 0.6);
      if (exit && (!best || distance < best.distance)) best = { distance, sign };
    }
    return best ? best.sign : 0;
  }

  bestExit(node, dir, fromEdge, minMatch) {
    let best = null;
    for (const edge of node.edges) {
      if (edge === fromEdge) continue;
      const sign = edge.a === node ? 1 : -1;
      const match = (dir.x * edge.dx + dir.y * edge.dy) * sign;
      if (match >= minMatch && (!best || match > best.match)) best = { edge, match };
    }
    return best;
  }

  stopAtBus() {
    return this.locationIds.find((id) => {
      const stop = this.map.locations[id];
      return Math.hypot(stop.x - this.bus.x, stop.y - this.bus.y) <= this.config.stopRadius;
    });
  }

  // --- People ------------------------------------------------------------

  spawnPerson() {
    const open = this.locationIds.filter((id) => this.waiting[id].length < this.config.maxWaitingPerStop);
    if (!open.length) return;
    const from = this.pick(open);
    const to = this.pick(this.locationIds.filter((id) => id !== from));
    // Each person keeps the same place in the queue until they leave.
    const taken = new Set(this.waiting[from].map((p) => p.slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    const patience = this.config.waitPatience;
    this.waiting[from].push({ id: this.nextPersonId++, from, to, slot, patience, timeLeft: patience });
  }

  ageEveryone(dt) {
    for (const id of this.locationIds) {
      this.waiting[id] = this.waiting[id].filter((person) => this.stillPatient(person, dt, 'missedStop', this.config.pointsMissedStop));
    }
    this.onboard = this.onboard.filter((person) => this.stillPatient(person, dt, 'missedRide', this.config.pointsMissedRide));
  }

  stillPatient(person, dt, type, points) {
    person.timeLeft -= dt;
    if (person.timeLeft > 0) return true;
    this.missed++;
    this.score += points;
    this.events.push({ type, person, points });
    return false;
  }

  // At a stop, people get off first and then on, one at a time.
  transferPeople(dt) {
    this.transferIn -= dt;
    if (this.transferIn > 0) return;
    const stop = this.stopAtBus();
    if (!stop) return;

    const leaving = this.onboard.find((p) => p.to === stop);
    if (leaving) {
      this.onboard = this.onboard.filter((p) => p !== leaving);
      this.delivered++;
      this.score += this.config.pointsDelivered;
      this.events.push({ type: 'delivered', person: leaving, at: stop, points: this.config.pointsDelivered });
    } else if (this.waiting[stop].length) {
      const person = this.waiting[stop].reduce((a, b) => (b.timeLeft < a.timeLeft ? b : a));
      this.waiting[stop] = this.waiting[stop].filter((p) => p !== person);
      person.patience = person.timeLeft = this.config.ridePatience;
      this.onboard.push(person);
      this.events.push({ type: 'boarded', person, at: stop });
    } else {
      return;
    }
    this.transferIn = this.config.transferEvery;
  }

  // What the signs above the bus show: one entry per destination.
  onboardByDestination() {
    const groups = new Map();
    for (const p of this.onboard) {
      const group = groups.get(p.to) ?? { to: p.to, count: 0, urgency: 1 };
      group.count++;
      group.urgency = Math.min(group.urgency, p.timeLeft / p.patience);
      groups.set(p.to, group);
    }
    return [...groups.values()];
  }

  pick(list) {
    return list[Math.floor(this.random() * list.length)];
  }
}
