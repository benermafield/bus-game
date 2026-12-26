// A simple player: drives to the most useful stop by the shortest route.
export function botSteer(game) {
  const { bus, roads } = game;
  const dist = Object.fromEntries(Object.keys(roads.nodes).map((id) => [id, Infinity]));
  const first = {};
  const { edge } = bus;
  dist[edge.a.id] = bus.along;
  first[edge.a.id] = { x: -edge.dx, y: -edge.dy };
  dist[edge.b.id] = edge.length - bus.along;
  first[edge.b.id] = { x: edge.dx, y: edge.dy };
  const todo = new Set(Object.values(roads.nodes));
  while (todo.size) {
    const node = [...todo].reduce((a, b) => (dist[b.id] < dist[a.id] ? b : a));
    todo.delete(node);
    for (const e of node.edges) {
      const far = e.a === node ? e.b : e.a;
      const d = dist[node.id] + e.length;
      if (d < dist[far.id]) {
        dist[far.id] = d;
        const sign = e.a === node ? 1 : -1;
        // Standing on the node already: steer along the next road instead.
        first[far.id] = dist[node.id] < 3 ? { x: e.dx * sign, y: e.dy * sign } : first[node.id];
      }
    }
  }
  const here = game.stopAtBus();
  const busyHere = here && (game.waiting[here].length || game.onboard.some((p) => p.to === here));
  if (busyHere) return { x: 0, y: 0 };
  let best = null;
  for (const id of game.locationIds) {
    const value = game.onboard.filter((p) => p.to === id).length * 1.5 + game.waiting[id].length;
    const score = value / (dist[id] + 80);
    if (value && (!best || score > best.score)) best = { id, score };
  }
  return best ? first[best.id] : { x: 0, y: 0 };
}

export function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
