import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSidebarCollapsed, saveSidebarCollapsed } from '../sidebarPreference'

const key = 'workshop.sidebar.state'
const mockStorage = (entries: Record<string, string> = {}) => {
  const values = new Map(Object.entries(entries))
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (name: string) => values.get(name) ?? null,
      setItem: (name: string, value: string) => values.set(name, value),
    },
  })
  return values
}

afterEach(() => vi.unstubAllGlobals())

describe('workshop sidebar preference', () => {
  it('starts expanded when the browser has no valid preference', () => {
    const values = mockStorage()
    expect(loadSidebarCollapsed()).toBe(false)
    values.set(key, 'unknown')
    expect(loadSidebarCollapsed()).toBe(false)
  })

  it('restores the last choice on a fresh read from browser storage', () => {
    const values = mockStorage()
    saveSidebarCollapsed(true)
    expect(values.get(key)).toBe('collapsed')
    expect(loadSidebarCollapsed()).toBe(true)
    saveSidebarCollapsed(false)
    expect(values.get(key)).toBe('expanded')
    expect(loadSidebarCollapsed()).toBe(false)
  })

  it('does not prevent toggling when browser storage is unavailable', () => {
    vi.stubGlobal('window', {
      get localStorage() { throw new Error('Storage blocked') },
    })
    expect(loadSidebarCollapsed()).toBe(false)
    expect(() => saveSidebarCollapsed(true)).not.toThrow()
  })
})
