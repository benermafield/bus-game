// Each icon is drawn in one colour inside a box from -10 to 10. `hole` is the
// colour behind it, used for details cut out of the shape.
const ICONS = {
  library(c, hole) {
    c.beginPath();
    c.moveTo(0, -5);
    c.quadraticCurveTo(-4, -9, -10, -7);
    c.lineTo(-10, 6);
    c.quadraticCurveTo(-4, 4, 0, 8);
    c.quadraticCurveTo(4, 4, 10, 6);
    c.lineTo(10, -7);
    c.quadraticCurveTo(4, -9, 0, -5);
    c.fill();
    c.strokeStyle = hole;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -5);
    c.lineTo(0, 8);
    for (const y of [-3.2, 0.6]) {
      c.moveTo(-7.5, y);
      c.lineTo(-3, y + 0.8);
      c.moveTo(7.5, y);
      c.lineTo(3, y + 0.8);
    }
    c.stroke();
  },
  park(c) {
    c.fillRect(-1.7, 2, 3.4, 8);
    c.beginPath();
    for (const [x, y, r] of [[0, -5, 5], [-4.5, 0, 4.6], [4.5, 0, 4.6]]) {
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, 7);
    }
    c.fill();
  },
  school(c) {
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(11, -2.5);
    c.lineTo(0, 3);
    c.lineTo(-11, -2.5);
    c.fill();
    c.beginPath();
    c.moveTo(-6, 1.8);
    c.lineTo(0, 4.8);
    c.lineTo(6, 1.8);
    c.lineTo(6, 6);
    c.quadraticCurveTo(0, 10, -6, 6);
    c.fill();
    c.fillRect(8.4, -2.5, 1.6, 8.5);
  },
  gym(c) {
    c.fillRect(-6, -1.6, 12, 3.2);
    for (const s of [-1, 1]) {
      box(c, s * 5.6 - 1.7, -7, 3.4, 14, 1.2);
      box(c, s * 9 - 1.4, -4.4, 2.8, 8.8, 1.2);
    }
  },
  shop(c) {
    c.beginPath();
    c.moveTo(-8.5, -3);
    c.lineTo(8.5, -3);
    c.lineTo(7, 9);
    c.lineTo(-7, 9);
    c.fill();
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, -3.5, 4.2, Math.PI, 0);
    c.stroke();
  },
  hospital(c) {
    box(c, -3, -9, 6, 18, 1);
    box(c, -9, -3, 18, 6, 1);
  },
};

function box(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

export function drawIcon(c, id, x, y, size, color, hole = '#fff') {
  c.save();
  c.translate(x, y);
  c.scale(size / 20, size / 20);
  c.fillStyle = c.strokeStyle = color;
  ICONS[id](c, hole);
  c.restore();
}
