// The discovery log: every find, bearing, event and warning, stamped with the expedition day.
// The HUD shows its newest lines; the chart and the end screen read it too.

const MAX_ENTRIES = 60;

/** Log kinds and the colour each is shown in. */
export const LOG_COLORS = {
  world: '#9fe3ff',
  signal: '#ffd36b',
  relic: '#fff1b8',
  event: '#d7b8ff',
  warn: '#ff8f7a',
  dock: '#a6ffcf',
};

/** Adds a line to the log: `kind` picks its colour; `value` is the data it paid, if any. */
export function addLog(state, kind, text, value = 0) {
  state.log.unshift({ day: Math.floor(state.expeditionDay) + 1, kind, text, value, color: LOG_COLORS[kind] ?? '#ffffff', age: 0 });
  if (state.log.length > MAX_ENTRIES) state.log.length = MAX_ENTRIES;
}

/** Ages the log's lines so the newest can glow as they arrive. */
export function ageLog(state, dt) {
  for (const entry of state.log) entry.age += dt;
}
