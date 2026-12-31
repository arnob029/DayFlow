/**
 * Where Tab should move inside a modal so focus wraps instead of leaving it.
 * `count` is the number of tabbable controls, `index` the focused one's
 * position (-1 if focus is on none of them). Returns the index to focus, or
 * null to let the browser move focus normally.
 */
export function wrapFocusIndex(count: number, index: number, backwards: boolean): number | null {
  if (count === 0) return null
  if (index < 0) return backwards ? count - 1 : 0
  if (backwards && index === 0) return count - 1
  if (!backwards && index === count - 1) return 0
  return null
}
