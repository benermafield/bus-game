import { LOCATION_TYPES } from './maps.js';
import { drawIcon } from './icons.js';

export const INK = '#2a2350';
export const BUILDING = { offset: 58, top: -52, size: 54 };

export function rounded(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

export function circle(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

export function buildingCentre(stop) {
  return stop.x + (stop.side === 'left' ? -BUILDING.offset : BUILDING.offset);
}

// Everything that never moves. `view` is the visible area in map units, which is
// bigger than the map on most screens, so the countryside carries on past it.
export function drawBackground(c, map, roads, view) {
  const random = seeded(7);
  c.fillStyle = '#8ede5b';
  c.fillRect(view.x, view.y, view.w, view.h);
  c.fillStyle = '#84d650';
  for (let y = -1000; y < view.y + view.h; y += 80) c.fillRect(view.x, y, view.w, 40);

  drawPlants(c, map, roads, view, random);
  drawRoads(c, map, roads);
  for (const [id, stop] of Object.entries(map.locations)) drawBuilding(c, id, buildingCentre(stop), stop.y + BUILDING.top);
}

function drawRoads(c, map, { edges, nodes }) {
  const stroke = (width, color, dash = []) => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.lineCap = dash.length ? 'butt' : 'round';
    c.setLineDash(dash);
    c.beginPath();
    for (const { a, b } of edges) {
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
    }
    c.stroke();
    c.setLineDash([]);
  };
  const stops = Object.entries(map.locations);
  stroke(42, '#fff3d6');
  for (const [, s] of stops) rounded(c, s.x - 30, s.y - 30, 60, 60, 14, '#fff3d6');
  stroke(33, '#5b5f7e');
  for (const [id, s] of stops) {
    rounded(c, s.x - 25, s.y - 25, 50, 50, 11, LOCATION_TYPES[id].color);
    rounded(c, s.x - 20.5, s.y - 20.5, 41, 41, 8, '#5b5f7e');
  }
  stroke(2.2, '#ffe27a', [7, 8]);
  // Tidy the middle of junctions and corners, where dashes would collide.
  for (const node of Object.values(nodes)) {
    if (!map.locations[node.id]) rounded(c, node.x - 8, node.y - 8, 16, 16, 5, '#5b5f7e');
  }
  for (const [, s] of stops) rounded(c, s.x - 20.5, s.y - 20.5, 41, 41, 8, '#5b5f7e');
}

function drawPlants(c, map, { edges }, view, random) {
  const clear = (x, y, gap) =>
    edges.every((e) => {
      const t = Math.max(0, Math.min(e.length, (x - e.a.x) * e.dx + (y - e.a.y) * e.dy));
      return Math.hypot(x - e.a.x - e.dx * t, y - e.a.y - e.dy * t) > 21 + gap;
    }) &&
    Object.values(map.locations).every((s) => {
      const bx = buildingCentre(s);
      return Math.abs(x - bx) > 34 + gap || y < s.y + BUILDING.top - 8 - gap || y > s.y + 108 + gap;
    });

  const placed = [];
  const scatter = (tries, gap, draw) => {
    for (let i = 0; i < tries; i++) {
      const x = view.x + random() * view.w;
      const y = view.y + random() * view.h;
      if (!clear(x, y, gap) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.gap + gap)) continue;
      placed.push({ x, y, gap });
      draw(x, y);
    }
  };
  const crowd = (view.w * view.h) / (400 * 740);
  scatter(60 * crowd, 40, (x, y) => drawPond(c, x, y));
  scatter(90 * crowd, 22, (x, y) => drawHouse(c, x, y, ['#ff7a59', '#4aa8ff', '#ffb52e', '#e868b0'][Math.floor(random() * 4)]));
  placed.sort((a, b) => a.y - b.y);
  scatter(170 * crowd, 12, (x, y) => drawTree(c, x, y, 10 + random() * 3));
  scatter(200 * crowd, 4, (x, y) => {
    const petal = ['#fff', '#ffd83d', '#ff8fc0'][Math.floor(random() * 3)];
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) circle(c, x + dx, y + dy, 1.7, petal);
    circle(c, x, y, 1.3, '#ff9d2e');
  });
}

function drawPond(c, x, y) {
  const blob = (grow, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x - 7, y, 24 + grow, 17 + grow, 0.2, 0, 7);
    c.ellipse(x + 12, y + 5, 17 + grow, 13 + grow, 0, 0, 7);
    c.fill();
  };
  blob(4, '#ffe9ad');
  blob(0, '#45c4f5');
  c.fillStyle = '#9be4ff';
  c.beginPath();
  c.ellipse(x - 12, y - 5, 9, 3, 0.2, 0, 7);
  c.fill();
  circle(c, x + 13, y + 6, 4, '#3fae4d');
  circle(c, x + 15, y + 4, 1.6, '#ff8fc0');
}

function drawTree(c, x, y, r) {
  c.fillStyle = 'rgba(42,60,40,.2)';
  c.beginPath();
  c.ellipse(x + 2, y + r * 0.85, r, r * 0.4, 0, 0, 7);
  c.fill();
  c.fillStyle = '#9a5b34';
  c.fillRect(x - 2, y, 4, r);
  circle(c, x, y - r * 0.35, r, '#2fa84f');
  circle(c, x - r * 0.25, y - r * 0.6, r * 0.6, '#55c665');
}

function drawHouse(c, x, y, roof) {
  c.fillStyle = 'rgba(42,60,40,.2)';
  c.fillRect(x - 13, y + 11, 30, 5);
  c.fillStyle = '#fff7e6';
  c.fillRect(x - 13, y - 4, 26, 18);
  c.fillStyle = roof;
  c.beginPath();
  c.moveTo(x - 17, y - 3);
  c.lineTo(x, y - 17);
  c.lineTo(x + 17, y - 3);
  c.fill();
  rounded(c, x - 9, y + 1, 7, 6, 1, '#7fd3ff');
  rounded(c, x + 2, y + 3, 6, 11, 1, '#9a5b34');
}

// The big buildings, each with its own shape. x is the centre, y the top.
const BUILDERS = {
  library(c, x, y, color) {
    c.fillStyle = '#fff';
    c.fillRect(x - 25, y + 24, 50, 30);
    c.fillStyle = '#bcd6ff';
    c.fillRect(x - 21, y + 28, 42, 22);
    c.fillStyle = '#fff';
    for (const dx of [-21, -10, 4, 15]) c.fillRect(x + dx, y + 27, 6, 24);
    c.fillStyle = color;
    c.fillRect(x - 27, y + 50, 54, 5);
    c.beginPath();
    c.moveTo(x - 29, y + 27);
    c.lineTo(x, y + 7);
    c.lineTo(x + 29, y + 27);
    c.fill();
  },
  park(c, x, y, color) {
    rounded(c, x - 27, y + 12, 54, 43, 9, '#5cc94d');
    c.fillStyle = '#ffe9ad';
    c.fillRect(x - 4, y + 30, 8, 25);
    drawTree(c, x - 17, y + 28, 11);
    drawTree(c, x + 17, y + 28, 11);
    c.fillStyle = '#fff';
    for (let dx = -26; dx <= 22; dx += 6) if (Math.abs(dx + 2) > 7) rounded(c, x + dx, y + 43, 4, 12, 2, '#fff');
    c.fillStyle = color;
    c.fillRect(x - 1.5, y + 16, 3, 20);
  },
  school(c, x, y, color) {
    c.fillStyle = '#ffe3bd';
    c.fillRect(x - 27, y + 30, 54, 25);
    c.fillRect(x - 12, y + 14, 24, 30);
    c.fillStyle = color;
    c.fillRect(x - 29, y + 26, 58, 7);
    windows(c, x, y + 37, [-23, -14, 8, 17]);
    rounded(c, x - 5, y + 41, 10, 14, 2, '#9a5b34');
  },
  gym(c, x, y, color) {
    rounded(c, x - 27, y + 16, 54, 39, 5, '#e4d3ff');
    rounded(c, x - 27, y + 14, 54, 14, 6, color);
    windows(c, x, y + 34, [-22, 14], 8, 12);
    rounded(c, x - 10, y + 36, 20, 19, 2, INK);
    c.fillStyle = '#7fd3ff';
    c.fillRect(x - 8, y + 38, 7, 17);
    c.fillRect(x + 1, y + 38, 7, 17);
  },
  shop(c, x, y, color) {
    rounded(c, x - 25, y + 16, 50, 39, 3, '#d4fbf6');
    windows(c, x, y + 40, [-21], 22, 10);
    rounded(c, x + 7, y + 38, 12, 17, 2, INK);
    for (let i = 0; i < 6; i++) rounded(c, x - 27 + i * 9, y + 24, 9, 12, [0, 0, 5, 5], i % 2 ? '#fff' : color);
  },
  hospital(c, x, y, color) {
    c.fillStyle = '#fff';
    c.fillRect(x - 27, y + 26, 54, 29);
    c.fillRect(x - 15, y + 12, 30, 40);
    c.fillStyle = color;
    c.fillRect(x - 27, y + 26, 54, 4);
    windows(c, x, y + 35, [-23, 15], 8, 7);
    rounded(c, x - 8, y + 38, 16, 17, 2, '#7fd3ff');
    c.fillStyle = '#fff';
    c.fillRect(x - 1, y + 38, 2, 17);
  },
};

function windows(c, x, y, offsets, w = 6, h = 8) {
  for (const dx of offsets) rounded(c, x + dx, y, w, h, 1.5, '#5cc6ff');
}

function drawBuilding(c, id, x, y) {
  const { color } = LOCATION_TYPES[id];
  c.fillStyle = 'rgba(42,60,40,.22)';
  c.fillRect(x - 25, y + 52, 56, 6);
  BUILDERS[id](c, x, y, color);
  drawSign(c, id, x, y);
}

export function drawSign(c, id, x, y, grow = 1) {
  const { color } = LOCATION_TYPES[id];
  circle(c, x, y + 11, 15 * grow, '#fff');
  circle(c, x, y + 11, 13 * grow, color);
  drawIcon(c, id, x, y + 11, 16 * grow, '#fff', color);
}

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
