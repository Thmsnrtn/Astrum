// ═══════════════════════════════════════════════════════════════════════
// MENU-BAR HOUR — the current planetary hour in the macOS menu bar (Tauri)
// ═══════════════════════════════════════════════════════════════════════
//  The title is the ruler's glyph and the minutes left ("♃︎ 42m"); the menu's
//  first row and the tooltip spell it out. The engine stays in JS, so the
//  web layer computes the hour and hands the strings to the tray. Outside
//  Tauri this is a no-op.

const NAMES = { saturn: "Saturn", jupiter: "Jupiter", mars: "Mars", sun: "the Sun", venus: "Venus", mercury: "Mercury", moon: "the Moon" };
// U+FE0E keeps the menu bar from drawing the glyphs as emoji.
const GLYPHS = { saturn: "♄︎", jupiter: "♃︎", mars: "♂︎", sun: "☉︎", venus: "♀︎", mercury: "☿︎", moon: "☽︎" };

const pad = n => String(n).padStart(2, "0");

// Pure: the strings for an hour from getPlanetaryHour / getPlanetaryHourUnequal.
export function menuBarHour(hour, now = new Date()) {
  if (!hour?.planet || !GLYPHS[hour.planet]) return null;
  const msLeft = Math.max(0, hour.msRemaining ?? 0);
  // Ceil, so the title never reads 0m while the hour is still running.
  const mins = Math.max(1, Math.ceil(msLeft / 60000));
  const left = mins >= 60 ? `${Math.floor(mins / 60)}h${pad(mins % 60)}` : `${mins}m`;
  const end = new Date(now.getTime() + msLeft);
  const ends = `${pad(end.getHours())}:${pad(end.getMinutes())}`;
  const name = NAMES[hour.planet];
  const next = NAMES[hour.nextPlanet];
  const approx = hour.polar ? " · equal hours" : hour.equal ? " · approximate" : "";
  return {
    title: `${GLYPHS[hour.planet]} ${left}`,
    tooltip: `Hour of ${name} · ends ${ends}${next ? ` · then ${next}` : ""}${approx}`,
  };
}

const isTauri = () => typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;
let last = "";

export async function pushMenuBarHour(hour, now = new Date()) {
  if (!isTauri()) return;
  const s = menuBarHour(hour, now);
  if (!s) return;
  const key = s.title + "\n" + s.tooltip;
  if (key === last) return;
  last = key;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_menu_bar_hour", s);
  } catch { last = ""; }
}
