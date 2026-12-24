import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/* All movement that CSS alone cannot do. Everything here does nothing for people who asked
 * their device for less motion. */

export const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Runs a state change inside a View Transition: the browser takes a picture before and after,
 * and moves anything that has the same view-transition-name in both from one to the other.
 * Browsers without it simply show the new state.
 */
export function morph(update) {
  if (!document.startViewTransition || lessMotion()) {
    update();
    return null;
  }
  // flushSync makes React finish the change before the browser takes the second picture.
  return document.startViewTransition(() => flushSync(update));
}

/**
 * Put the returned ref on a list whose items have a data-key. When items leave or arrive, the
 * others glide to their new place instead of jumping (the "FLIP" technique: compare each
 * item's position before and after, start it at the old one, and animate to the new one).
 */
export function useGlide() {
  const list = useRef(null);
  const before = useRef(null);
  useLayoutEffect(() => {
    const now = new Map();
    for (const item of list.current?.children ?? []) {
      // Measured from the top of the list, so content loading above it does not count as movement.
      const top = item.offsetTop - list.current.offsetTop;
      now.set(item.dataset.key, top);
      if (!before.current || lessMotion()) continue;
      const old = before.current.get(item.dataset.key);
      const from = old === undefined ? { opacity: 0, translate: '0 -12px' } : { translate: `0 ${old - top}px` };
      if (old !== top) item.animate([from, { opacity: 1, translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
    }
    before.current = now;
  });
  return list;
}

/**
 * Steps through a list. `seconds` gives how long each item stays. Stops on the last item, or
 * with `loop` starts again.
 */
export function useTour(list, seconds, { loop = false, paused = false } = {}) {
  const [at, setAt] = useState(0);
  const wait = seconds(list[at]);
  useEffect(() => {
    if (paused || lessMotion() || (!loop && at === list.length - 1)) return undefined;
    const timer = setTimeout(() => setAt((at + 1) % list.length), wait * 1000);
    return () => clearTimeout(timer);
  }, [at, list, wait, loop, paused]);
  return list[at];
}
