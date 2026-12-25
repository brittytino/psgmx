/** Options that only make sense in their written order, like "All of the above" or "Both A and B". */
const FIXED = /\b(above|below|both|neither|none of|all of|options?\s+[a-d1-4]|[a-d] (and|or) [a-d]|(i|ii|iii) (and|or|only))\b/i

function seedOf(text: string): number {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  return hash >>> 0
}

/**
 * The order to show answers in, as positions in the original list. Always the
 * same for one question and person, so nothing jumps after a reload, but not the
 * order they are stored in: most question lists put the right answer first.
 */
export function answerOrder(seed: string, options: string[]): number[] {
  const order = options.map((_, index) => index)
  if (options.some((option) => FIXED.test(option))) return order
  let state = seedOf(seed)
  for (let index = order.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const other = Math.floor((state / 4294967296) * (index + 1))
    ;[order[index], order[other]] = [order[other], order[index]]
  }
  return order
}
