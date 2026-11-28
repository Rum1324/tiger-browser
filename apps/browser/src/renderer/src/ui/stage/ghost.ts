/**
 * "A copy crosses" (DESIGN.md 2.4, 6.1): a ghost of the active tab row lifts, travels to the first
 * slot of the shelf and fades into the item row. The tab itself never moves. The ghost is a
 * decorative copy laid over the sidebar for the length of the sequence (prototype boot.js), drawn by
 * the ported `.tab--ghost` and `.is-sharing` rules; reduced motion hides it (app.css).
 * Returns the cleanup.
 */
export function launchGhost(doc: Document, durationMs: number): () => void {
  const sidebar = doc.querySelector<HTMLElement>('[data-region="sidebar"] .sidebar')
  const tab = sidebar?.querySelector<HTMLElement>('.tab.is-active')
  const slot = sidebar?.querySelector<HTMLElement>('.items .item')
  if (!sidebar || !tab || !slot) return () => {}
  const ghost = tab.cloneNode(true) as HTMLElement
  ghost.className = 'tab tab--ghost'
  ghost.setAttribute('aria-hidden', 'true')
  ghost.removeAttribute('id')
  ghost.removeAttribute('data-testid')
  ghost.tabIndex = -1
  for (const el of ghost.querySelectorAll('[id], [data-testid], button, .tab-trail')) {
    if (el.classList.contains('tab-trail')) el.remove()
    else {
      el.removeAttribute('id')
      el.removeAttribute('data-testid')
    }
  }
  const side = sidebar.getBoundingClientRect()
  const to = slot.getBoundingClientRect()
  const from = tab.getBoundingClientRect()
  ghost.style.top = `${to.top - side.top + 6}px`
  ghost.style.setProperty('--from', `${from.top - to.top - 6}px`)
  sidebar.append(ghost)
  const timer = setTimeout(() => ghost.remove(), durationMs)
  return () => {
    clearTimeout(timer)
    ghost.remove()
  }
}
