/**
 * One object per server process. Next.js compiles pages, API routes and the
 * proxy separately, so a plain module variable exists once in each of them and
 * clearing it in one leaves the others stale.
 */
export function shared<T extends object>(name: string, initial: T): T {
  const store = globalThis as unknown as Record<symbol, T | undefined>
  return (store[Symbol.for(`placement.${name}`)] ??= initial)
}
