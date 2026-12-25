/** A small seeded generator, so that every failing case can be reproduced. */
export interface Random {
  int(below: number): number;
  pick<T>(items: readonly T[]): T;
  times<T>(min: number, max: number, make: () => T): T[];
}

/** mulberry32. */
export function random(seed: number): Random {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (below: number): number => Math.floor(next() * below);
  return {
    int,
    pick: <T>(items: readonly T[]): T => items[int(items.length)] as T,
    times: <T>(min: number, max: number, make: () => T): T[] =>
      Array.from({ length: min + int(max - min + 1) }, make),
  };
}
