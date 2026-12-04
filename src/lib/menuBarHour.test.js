import { describe, it, expect } from "vitest";
import { menuBarHour } from "./menuBarHour.js";
import { getPlanetaryHourUnequal } from "../engine/astro.js";

const at = new Date(2026, 9, 30, 12, 14, 0); // local clock; only the end time reads it

describe("menuBarHour", () => {
  it("titles the ruler and the minutes left, with text-style glyphs", () => {
    const s = menuBarHour({ planet: "mars", nextPlanet: "sun", msRemaining: 25 * 60000 }, at);
    expect(s.title).toBe("♂︎ 25m");
    expect(s.tooltip).toBe("Hour of Mars · ends 12:39 · then the Sun");
  });

  it("rounds up, so a running hour never reads 0m", () => {
    expect(menuBarHour({ planet: "venus", msRemaining: 20000 }, at).title).toBe("♀︎ 1m");
    expect(menuBarHour({ planet: "venus", msRemaining: 0 }, at).title).toBe("♀︎ 1m");
  });

  it("writes long night hours as hours and minutes", () => {
    expect(menuBarHour({ planet: "moon", msRemaining: 67 * 60000 }, at).title).toBe("☽︎ 1h07");
  });

  it("says when the hours are approximate or equal", () => {
    expect(menuBarHour({ planet: "sun", msRemaining: 6e5, equal: true }, at).tooltip).toMatch(/approximate$/);
    expect(menuBarHour({ planet: "sun", msRemaining: 6e5, equal: true, polar: true }, at).tooltip).toMatch(/equal hours$/);
  });

  it("returns null without an hour", () => {
    expect(menuBarHour(null)).toBeNull();
    expect(menuBarHour({ planet: "pluto", msRemaining: 1 })).toBeNull();
  });

  it("agrees with the engine for a real place", () => {
    const now = new Date(Date.UTC(2026, 9, 30, 16, 14));
    const h = getPlanetaryHourUnequal(now, 40.7167, -74.0);
    const s = menuBarHour(h, now);
    expect(s.title.startsWith({ mars: "♂", sun: "☉", venus: "♀", mercury: "☿", moon: "☽", saturn: "♄", jupiter: "♃" }[h.planet])).toBe(true);
    expect(s.tooltip).toContain("Hour of");
  });
});
