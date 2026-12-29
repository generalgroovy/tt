// Run manually with node tests/benchmark.cjs. The reference checks every
// rectangle with the same exact swept geometry. This is not a frame-rate test.
const assert = require('node:assert/strict');
(async () => {
  const { sweepCircleRect } = await import('../src/collision.js');
  const { firstBlockContact } = await import('../src/skill-depth.js');
  const { circleRect } = await import('../src/utils.js');
  const blocks = Array.from({ length: 58 }, (_, i) => ({
    x: 300 + (i % 8) * 80,
    y: 52 + Math.floor(i / 8) * 60,
    w: 18,
    h: 18
  }));
  const paths = Array.from({ length: 81 }, (_, i) => ({
    prevX: 95 + ((i * 59) % 920),
    prevY: 20 + ((i * 41) % 540),
    x: 110 + ((i * 59) % 920),
    y: 24 + ((i * 41) % 540),
    r: 7
  }));
  function exact(blocks, ball) {
    let first = null,
      time = Infinity;
    for (const block of blocks) {
      const hit = sweepCircleRect({ x: ball.prevX, y: ball.prevY }, ball, ball.r, block);
      const t = hit?.t ?? (circleRect(ball, block) ? 1 : Infinity);
      if (t < time) {
        first = block;
        time = t;
      }
    }
    return first;
  }
  const fast = (blocks, ball) => firstBlockContact(blocks, ball)?.block ?? null;
  for (const ball of paths) assert.equal(exact(blocks, ball), fast(blocks, ball));
  const run = (fn) => {
    let hits = 0;
    const start = performance.now();
    for (let i = 0; i < 10; i++) for (const ball of paths) hits += Boolean(fn(blocks, ball));
    assert.ok(hits > 0);
    return (performance.now() - start) / 10;
  };
  const full = [],
    filtered = [];
  for (let i = 0; i < 18; i++) {
    const a = run(exact),
      b = run(fast);
    if (i > 2) {
      full.push(a);
      filtered.push(b);
    }
  }
  const median = (values) => Number(values.sort((a, b) => a - b)[7].toFixed(3));
  console.log(
    JSON.stringify({
      node: process.version,
      batches: 15,
      paths: paths.length,
      blocks: blocks.length,
      fullMs: median(full),
      filteredMs: median(filtered)
    })
  );
})();
