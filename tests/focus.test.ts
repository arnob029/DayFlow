import { describe, expect, it } from 'vitest'
import { wrapFocusIndex } from '../src/lib/focus.ts'

// Regression: in Edge, Shift+Tab from the dialog's first control (Close) left
// the open dialog for the page and then the browser toolbar.
describe('dialog focus wrap', () => {
  const count = 9 // e.g. Close, form fields…, Cancel, Add task

  it('wraps Shift+Tab from the first control to the last', () => {
    expect(wrapFocusIndex(count, 0, true)).toBe(count - 1)
  })

  it('wraps Tab from the last control to the first', () => {
    expect(wrapFocusIndex(count, count - 1, false)).toBe(0)
  })

  it('leaves moves between inner controls to the browser', () => {
    expect(wrapFocusIndex(count, 0, false)).toBeNull()
    expect(wrapFocusIndex(count, 4, true)).toBeNull()
    expect(wrapFocusIndex(count, 4, false)).toBeNull()
    expect(wrapFocusIndex(count, count - 1, true)).toBeNull()
  })

  it('brings focus back into the dialog when it is on none of its controls', () => {
    expect(wrapFocusIndex(count, -1, false)).toBe(0)
    expect(wrapFocusIndex(count, -1, true)).toBe(count - 1)
  })

  it('keeps focus on a single control', () => {
    expect(wrapFocusIndex(1, 0, true)).toBe(0)
    expect(wrapFocusIndex(1, 0, false)).toBe(0)
  })

  it('does nothing when there is nothing to focus', () => {
    expect(wrapFocusIndex(0, -1, false)).toBeNull()
    expect(wrapFocusIndex(0, -1, true)).toBeNull()
  })
})
