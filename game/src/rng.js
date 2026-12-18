// Deterministic pseudo-random generator so ?seed=N reproduces an exact game.
// mulberry32: tiny, fast, good enough for card shuffles and AI tie-breaks.
export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    // float in [0,1)
    float: next,
    // integer in [0, n)
    int: (n) => Math.floor(next() * n),
    // pick one element
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // Fisher-Yates in place, returns same array
    shuffle: (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    },
  };
}
