import { useCallback, useEffect, useRef, useState } from 'react';
import { recall, remember } from './storage.js';

const KEY = 'kitroom-rail';
const MIN = 190;
const MAX = 380;
const SNAP = 140; // dragged narrower than this, only the icons are left
const clamp = (width) => Math.round(Math.min(MAX, innerWidth * 0.34, Math.max(MIN, width)));

/**
 * The side rail: how wide it is, and whether it shows only icons. Drag the edge, press the
 * button, use Ctrl+B, or move the edge with the arrow keys. The choice is remembered.
 */
export function useRail() {
  const shell = useRef(null);
  const dragging = useRef(false);
  const [rail, setRail] = useState(() => ({ slim: false, width: null, ...recall(KEY) }));

  useEffect(() => remember(KEY, rail), [rail]);

  const toggle = useCallback(() => setRail((r) => ({ ...r, slim: !r.slim })), []);
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b') return;
      e.preventDefault();
      toggle();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [toggle]);

  const stop = (e) => {
    if (!dragging.current) return;
    dragging.current = false;
    delete shell.current.dataset.dragging;
    const slim = e.clientX < SNAP;
    setRail((r) => ({ slim, width: slim ? r.width : clamp(e.clientX) }));
  };

  const edge = {
    onPointerDown: (e) => {
      e.preventDefault();
      // All further movement comes to the edge, even when the pointer is somewhere else.
      e.currentTarget.setPointerCapture(e.pointerId);
      dragging.current = true;
      shell.current.dataset.dragging = '';
    },
    onPointerMove: (e) => {
      if (!dragging.current) return;
      const slim = e.clientX < SNAP;
      // The width is written straight to the page. Going through React would draw every
      // equipment scene again for each pixel.
      if (!slim) shell.current.style.setProperty('--rail-width', `${clamp(e.clientX)}px`);
      if (slim !== rail.slim) setRail((r) => ({ ...r, slim }));
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onDoubleClick: toggle,
    onKeyDown: (e) => {
      const step = { ArrowLeft: -20, ArrowRight: 20 }[e.key];
      if (e.key === 'Enter') toggle();
      if (!step) return;
      const now = e.currentTarget.parentElement.offsetWidth;
      if (rail.slim) setRail((r) => ({ ...r, slim: step < 0 }));
      else if (now + step < MIN) setRail((r) => ({ ...r, slim: true }));
      else setRail({ slim: false, width: clamp(now + step) });
    },
  };

  return { shell, slim: rail.slim, width: rail.width, toggle, edge };
}
