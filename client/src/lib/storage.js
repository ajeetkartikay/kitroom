/* Small choices remembered in this browser. Storage can be blocked, for example in some
 * private windows. The app then works as usual and forgets the choice on reload. */

export function recall(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export function remember(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not important */ }
}
