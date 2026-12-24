import { useState } from 'react';
import { lessMotion } from './motion.js';
import { recall, remember } from './storage.js';

const KEY = 'kitroom-theme';
const root = document.documentElement;

/** Called before the first render, so the page never flashes in the wrong colours. */
export function startTheme() {
  root.dataset.theme = recall(KEY) ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

/** The current theme, and a click handler that switches it. */
export function useTheme() {
  const [theme, setTheme] = useState(root.dataset.theme);

  const toggle = async (event) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const apply = () => { root.dataset.theme = next; };
    setTheme(next);
    remember(KEY, next);
    if (!document.startViewTransition || lessMotion()) return apply();

    // The new theme spreads out from the button, like lights coming on over a pitch.
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.dataset.switching = '';
    const transition = document.startViewTransition(apply);
    transition.finished.finally(() => delete root.dataset.switching);
    await transition.ready;
    return root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  };

  return { theme, toggle };
}
