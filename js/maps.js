// A location type is what a place looks like; a map says where places are.
export const LOCATION_TYPES = {
  library: { name: 'Library', color: '#2f7bf0' },
  park: { name: 'Park', color: '#1f9d45' },
  school: { name: 'School', color: '#f57c00' },
  gym: { name: 'Gym', color: '#8a45e6' },
  shop: { name: 'Shop', color: '#009aa6' },
  hospital: { name: 'Hospital', color: '#e6315b' },
};

// To add a map: list its stops, any extra road points (corners and junctions),
// and the roads joining them. Each road is a chain of names. Roads may only meet
// at a named point. `side` is the side of the road the building and queue go on;
// leave about 70 units free there, and about 105 below the stop.
export const MAPS = {
  town: {
    name: 'Town',
    width: 400,
    height: 740,
    start: 'crossMid',
    locations: {
      library: { x: 92, y: 80, side: 'left' },
      park: { x: 308, y: 64, side: 'right' },
      school: { x: 92, y: 340, side: 'left' },
      gym: { x: 308, y: 320, side: 'right' },
      shop: { x: 92, y: 620, side: 'left' },
      hospital: { x: 308, y: 600, side: 'right' },
    },
    points: {
      libraryBend: { x: 92, y: 205 },
      crossTop: { x: 165, y: 155 },
      crossMid: { x: 165, y: 205 },
      crossLow: { x: 165, y: 255 },
      schoolBend: { x: 92, y: 255 },
      parkFork: { x: 222, y: 155 },
      parkBend: { x: 222, y: 64 },
      gymFork: { x: 266, y: 155 },
      parkCorner: { x: 308, y: 155 },
      gymBend1: { x: 266, y: 236 },
      gymBend2: { x: 308, y: 236 },
      schoolExit: { x: 158, y: 340 },
      midFork: { x: 158, y: 398 },
      gymExit: { x: 308, y: 398 },
      jog1: { x: 158, y: 458 },
      jog2: { x: 200, y: 458 },
      southFork: { x: 200, y: 505 },
      hospitalBend: { x: 308, y: 505 },
      shopBend1: { x: 200, y: 555 },
      shopBend2: { x: 92, y: 555 },
    },
    roads: [
      ['library', 'libraryBend', 'crossMid'],
      ['crossTop', 'crossMid', 'crossLow', 'schoolBend', 'school'],
      ['crossTop', 'parkFork', 'gymFork', 'parkCorner', 'park'],
      ['parkFork', 'parkBend', 'park'],
      ['gymFork', 'gymBend1', 'gymBend2', 'gym'],
      ['school', 'schoolExit', 'midFork', 'jog1', 'jog2', 'southFork'],
      ['gym', 'gymExit', 'midFork'],
      ['southFork', 'hospitalBend', 'hospital'],
      ['southFork', 'shopBend1', 'shopBend2', 'shop'],
    ],
  },
};

// Turns the map's road chains into nodes and edges the bus can drive along.
export function buildRoads(map) {
  const nodes = {};
  for (const [id, p] of Object.entries({ ...map.points, ...map.locations })) {
    nodes[id] = { id, x: p.x, y: p.y, edges: [] };
  }
  const edges = [];
  for (const chain of map.roads) {
    for (let i = 1; i < chain.length; i++) {
      const a = nodes[chain[i - 1]];
      const b = nodes[chain[i]];
      if (!a || !b) throw new Error(`Unknown road point in ${chain.join(' > ')}`);
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const edge = { a, b, length, dx: (b.x - a.x) / length, dy: (b.y - a.y) / length };
      edges.push(edge);
      a.edges.push(edge);
      b.edges.push(edge);
    }
  }
  return { nodes, edges };
}
