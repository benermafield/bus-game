import { LOCATION_TYPES } from './maps.js';
import { drawIcon } from './icons.js';
import { drawBackground, drawSign, buildingCentre, rounded, circle, BUILDING, INK } from './scenery.js';

const SHIRTS = ['#ff5d5d', '#ffb52e', '#3fa9f5', '#b06bf0', '#ff7ac0', '#26b8a0'];
const SKIN = ['#ffd9b5', '#e8b088', '#b97a50', '#7d4b2e'];
const HAIR = ['#3b2417', '#7a4a21', '#f0c050', '#1d1b26', '#c4552d'];
const FONT = '"Lilita One", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';

const mix = (id, list, step) => list[(id * step) % list.length];
const urgencyColor = (left) => (left > 0.5 ? '#25b34b' : left > 0.25 ? '#ff9800' : '#f0243c');

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.background = document.createElement('canvas');
    this.time = 0;
    this.effects = [];
  }

  setGame(game) {
    this.game = game;
    this.effects = [];
    this.drawn = { x: game.bus.x, y: game.bus.y, angle: Math.atan2(game.bus.dy, game.bus.dx) };
    if (this.scale) this.paintBackground();
  }

  // `inset` is the strip at the top that the score bar covers, in CSS pixels.
  resize(width, height, inset) {
    const { map } = this.game;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (const canvas of [this.canvas, this.background]) {
      canvas.width = Math.round(width * this.dpr);
      canvas.height = Math.round(height * this.dpr);
    }
    this.scale = Math.min(width / map.width, (height - inset) / map.height);
    this.left = (width - map.width * this.scale) / 2;
    this.top = inset + (height - inset - map.height * this.scale) / 2;
    this.view = { x: -this.left / this.scale, y: -this.top / this.scale, w: width / this.scale, h: height / this.scale };
    this.safeTop = (inset - this.top) / this.scale;
    this.paintBackground();
  }

  useMapUnits(c) {
    const s = this.dpr * this.scale;
    c.setTransform(s, 0, 0, s, this.left * this.dpr, this.top * this.dpr);
  }

  paintBackground() {
    const c = this.background.getContext('2d');
    this.useMapUnits(c);
    drawBackground(c, this.game.map, this.game.roads, this.view);
  }

  // Turn what just happened into little animations.
  react(event) {
    const { person } = event;
    if (event.type === 'boarded') {
      this.effects.push({ kind: 'hop', person, from: this.queueSpot(person), to: this.drawn, life: 0.3, age: 0 });
    } else if (event.type === 'delivered') {
      const stop = this.game.map.locations[event.at];
      const door = { x: buildingCentre(stop), y: stop.y };
      this.effects.push({ kind: 'hop', person, from: { x: this.drawn.x, y: this.drawn.y }, to: door, life: 0.45, age: 0 });
      this.pop(`+${event.points}`, door.x, door.y - 34, '#fff', '#168a3c');
    } else if (event.type === 'missedStop') {
      const spot = this.queueSpot(person);
      this.pop(`${event.points}`, spot.x, spot.y - 20, '#fff', '#d3122d');
    } else if (event.type === 'missedRide') {
      this.pop(`${event.points}`, this.drawn.x, this.drawn.y - 30, '#fff', '#d3122d');
    }
  }

  pop(text, x, y, fill, edge) {
    this.effects.push({ kind: 'pop', text, x, y, fill, edge, life: 1.1, age: 0 });
  }

  // People queue two abreast below the building.
  queueSpot({ from, slot }) {
    const stop = this.game.map.locations[from];
    return { x: buildingCentre(stop) + (slot % 2 ? 15 : -15), y: stop.y + 46 + Math.floor(slot / 2) * 48 };
  }

  draw(dt) {
    const { c, game } = this;
    this.time += dt;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.background, 0, 0);
    this.useMapUnits(c);

    this.followBus(dt);
    const groups = game.onboardByDestination();
    for (const { to } of groups) {
      const stop = game.map.locations[to];
      drawSign(c, to, buildingCentre(stop), stop.y + BUILDING.top, 1.12 + Math.sin(this.time * 6) * 0.1);
    }
    for (const queue of Object.values(game.waiting)) {
      for (const person of [...queue].sort((a, b) => a.slot - b.slot)) this.drawWaiting(person);
    }
    this.drawBus();
    this.drawEffects(dt);
    this.drawBusSigns(groups);
  }

  // The bus turns on the spot in the rules; trailing it slightly makes it swing
  // round corners on screen.
  followBus(dt) {
    const { bus } = this.game;
    const d = this.drawn;
    const ease = 1 - Math.exp(-dt * 16);
    d.x += (bus.x - d.x) * ease;
    d.y += (bus.y - d.y) * ease;
    let turn = Math.atan2(bus.dy, bus.dx) - d.angle;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    d.angle += turn * (1 - Math.exp(-dt * 13));
  }

  drawBus() {
    const { c, drawn } = this;
    c.save();
    c.translate(drawn.x + 2, drawn.y + 4);
    c.rotate(drawn.angle);
    rounded(c, -22, -11.5, 44, 23, 6, 'rgba(30,25,60,.35)');
    c.restore();
    c.save();
    c.translate(drawn.x, drawn.y);
    c.rotate(drawn.angle);
    for (const x of [-15, 9]) for (const y of [-13, 9.5]) rounded(c, x, y, 8, 3.5, 1.5, '#1d1b26');
    rounded(c, -22, -11.5, 44, 23, 6, '#e01f3d');
    for (let x = -17; x < 10; x += 7) {
      rounded(c, x, -10.5, 5, 3.5, 1, '#a9e6ff');
      rounded(c, x, 7, 5, 3.5, 1, '#a9e6ff');
    }
    rounded(c, 13, -9, 5.5, 18, 2.5, '#a9e6ff');
    rounded(c, -19, -6, 30, 12, 3, '#ff5a6e');
    rounded(c, -15, -3.2, 8, 6.4, 1.5, '#fff');
    rounded(c, -2, -3.2, 8, 6.4, 1.5, '#fff');
    circle(c, 20.6, -7.5, 1.8, '#ffe95c');
    circle(c, 20.6, 7.5, 1.8, '#ffe95c');
    c.restore();
  }

  drawPerson(person, x, y) {
    const { c } = this;
    c.fillStyle = 'rgba(42,60,40,.25)';
    c.beginPath();
    c.ellipse(x, y + 8, 7, 2.5, 0, 0, 7);
    c.fill();
    rounded(c, x - 4, y + 2, 3.2, 6, 1, INK);
    rounded(c, x + 0.8, y + 2, 3.2, 6, 1, INK);
    rounded(c, x - 5.5, y - 5, 11, 10, 4, mix(person.id, SHIRTS, 5));
    circle(c, x, y - 9.5, 5, mix(person.id, HAIR, 3));
    circle(c, x, y - 8.3, 4.2, mix(person.id, SKIN, 3));
    circle(c, x - 1.6, y - 8.4, 0.7, INK);
    circle(c, x + 1.6, y - 8.4, 0.7, INK);
  }

  drawWaiting(person) {
    const spot = this.queueSpot(person);
    const left = person.timeLeft / person.patience;
    const hurry = left < 0.25;
    const shake = hurry ? Math.sin(this.time * 34) * 1.1 : 0;
    const bounce = Math.abs(Math.sin(this.time * (hurry ? 9 : 3) + person.id)) * 1.6;
    this.drawPerson(person, spot.x + shake, spot.y - bounce);
    this.drawTimer(person.to, spot.x + shake, spot.y - 27, 11.5, left);
  }

  // A destination icon inside a ring that empties as time runs out.
  drawTimer(id, x, y, r, left) {
    const { c } = this;
    circle(c, x, y, r + 1.2, INK);
    circle(c, x, y, r, '#fff');
    c.lineWidth = 3;
    c.lineCap = 'butt';
    c.strokeStyle = urgencyColor(left);
    c.beginPath();
    c.arc(x, y, r - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, left));
    c.stroke();
    drawIcon(c, id, x, y, r * 1.12, LOCATION_TYPES[id].color);
  }

  // Above the bus: who is on board, as an icon and head count per destination.
  drawBusSigns(groups) {
    if (!groups.length) return;
    const { c, drawn, view } = this;
    const width = 45;
    const height = 29;
    const perRow = 3;
    const rows = Math.ceil(groups.length / perRow);
    const bottom = Math.max(drawn.y - 23, this.safeTop + rows * height + 2);
    groups.forEach((group, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, groups.length - row * perRow);
      const total = inRow * width;
      const start = Math.max(view.x + 3, Math.min(view.x + view.w - total - 3, drawn.x - total / 2));
      const x = start + (i % perRow) * width;
      const y = bottom - (rows - row) * height;
      rounded(c, x, y, width - 2, height - 2, 13.5, INK);
      rounded(c, x + 1.5, y + 1.5, width - 5, height - 5, 12, '#fff');
      this.drawTimer(group.to, x + 14, y + 13.5, 11, group.urgency);
      c.font = `18px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText(group.count, x + 33, y + 14.5);
    });
  }

  drawEffects(dt) {
    const { c } = this;
    for (const e of this.effects) {
      e.age += dt;
      const t = Math.min(1, e.age / e.life);
      if (e.kind === 'hop') {
        const x = e.from.x + (e.to.x - e.from.x) * t;
        const y = e.from.y + (e.to.y - e.from.y) * t - Math.sin(t * Math.PI) * 16;
        this.drawPerson(e.person, x, y);
      } else {
        c.globalAlpha = t < 0.6 ? 1 : (1 - t) / 0.4;
        c.font = `24px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = 6;
        c.strokeStyle = e.edge;
        c.fillStyle = e.fill;
        const y = e.y - t * 26;
        c.strokeText(e.text, e.x, y);
        c.fillText(e.text, e.x, y);
        c.globalAlpha = 1;
      }
    }
    this.effects = this.effects.filter((e) => e.age < e.life);
  }
}
