const key = 'workshop.sidebar.state'

export function loadSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(key) === 'collapsed'
  } catch {
    return false
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(key, collapsed ? 'collapsed' : 'expanded')
  } catch {
    // Storage restrictions must not prevent the sidebar from moving.
  }
}
