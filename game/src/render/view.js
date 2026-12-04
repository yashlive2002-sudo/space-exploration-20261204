// The canvas and its logical screen: every renderer draws into a 1280 x 720 space, which this
// module scales to fit the window (letterboxed, sharp on high-DPI displays) and maps clicks back
// into.
import { VIEW } from '../config.js';

/** Wraps `canvas`: begin() prepares a frame; toLogical() maps client coordinates to the logical screen. */
export function createView(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dpr = 1;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(w / VIEW.width, h / VIEW.height);
    offsetX = (w - VIEW.width * scale) / 2;
    offsetY = (h - VIEW.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    ctx,
    /** Clears the whole canvas and sets the logical transform, clipped to the logical screen. */
    begin() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#03040a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW.width, VIEW.height);
      ctx.clip();
    },
    end() {
      ctx.restore();
    },
    toLogical(clientX, clientY) {
      return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
    },
  };
}
