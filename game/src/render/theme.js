// The look of the interface: a surveyor's brass-and-glass instrument panel. Colours, fonts and the
// small drawing helpers (panels, gauges, labels, pips) that the HUD, chart and screens share.

export const COLORS = {
  ink: '#e9eef8',
  dim: '#8c96b4',
  faint: '#4d5675',
  brass: '#f2c46d',
  brassDim: 'rgba(242, 196, 109, 0.45)',
  cyan: '#7fe6ff',
  panel: 'rgba(8, 12, 30, 0.82)',
  panelEdge: 'rgba(242, 196, 109, 0.42)',
  fuel: '#ffb347',
  hull: '#ff7f8f',
  life: '#7dffc4',
  data: '#9fe3ff',
  warn: '#ff8f7a',
};

export const FONTS = {
  title: '"Palatino Linotype", Palatino, Georgia, serif',
  ui: '"Segoe UI", "Trebuchet MS", system-ui, sans-serif',
  mono: 'Consolas, "Cascadia Mono", Menlo, monospace',
};

/** A framed glass panel with clipped brass corners. */
export function drawPanel(ctx, x, y, w, h, title = null) {
  const c = 10;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + c + 8);
  ctx.lineTo(x, y + c);
  ctx.lineTo(x + c, y);
  ctx.lineTo(x + c + 8, y);
  ctx.moveTo(x + w, y + h - c - 8);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + w - c - 8, y + h);
  ctx.stroke();
  if (title) {
    ctx.fillStyle = COLORS.brass;
    ctx.font = `700 11px ${FONTS.ui}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 12, y + 8);
    ctx.fillStyle = COLORS.brassDim;
    ctx.fillRect(x + 12, y + 23, w - 24, 1);
  }
  ctx.restore();
}

/** Text with a font, colour and alignment in one call. */
export function label(ctx, text, x, y, { size = 12, weight = 400, color = COLORS.ink, align = 'left', base = 'alphabetic', font = FONTS.ui } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(text, x, y);
}

/** A labelled gauge bar: name on the left, value on the right, segmented fill below. */
export function drawGauge(ctx, x, y, w, name, value, max, color, valueText) {
  label(ctx, name, x, y, { size: 11, weight: 700, color: COLORS.dim });
  label(ctx, valueText, x + w, y, { size: 13, weight: 700, color, align: 'right', font: FONTS.mono });
  const barY = y + 5;
  const h = 8;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(x, barY, w, h);
  const share = Math.max(0, Math.min(1, value / max));
  const low = share < 0.25;
  ctx.fillStyle = color;
  ctx.globalAlpha = low ? 0.65 + 0.35 * Math.sin(performance.now() / 120) : 1;
  ctx.fillRect(x, barY, w * share, h);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(3,4,10,0.55)';
  for (let i = 1; i < 20; i += 1) ctx.fillRect(x + (w * i) / 20, barY, 1, h);
}

/** A small diamond pip, filled or hollow. */
export function drawPip(ctx, x, y, r, color, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Thousands as "4.2k" for distances, plain below 1000. */
export function shortDistance(units) {
  return units >= 1000 ? `${(units / 1000).toFixed(1)}k` : `${Math.round(units)}`;
}

/** A number with thousands separators. */
export function grouped(n) {
  return Math.round(n).toLocaleString('en-US');
}

/** Splits `text` into at most `maxLines` lines that fit `maxWidth` in the current font. */
export function wrapText(ctx, text, maxWidth, maxLines = 2) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = fitText(ctx, `${lines[maxLines - 1]} …`, maxWidth);
  }
  return lines;
}

/** Shortens `text` with an ellipsis to fit `maxWidth` in the current font. */
export function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}
