import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CSS } from "../ui/theme.js";

const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const directive = name => (conf.app.security.csp.split(";").map(s => s.trim()).find(s => s.startsWith(name + " ")) || "");

describe("desktop (Tauri) security config", () => {
  // Tauri adds hashes to style-src at build time; once a hash is present,
  // WebKit ignores 'unsafe-inline' and drops the global <style>{CSS}</style>,
  // which is how the Mac app lost every class-based style. Browsers never
  // see this, so only this test guards it.
  it("leaves style-src alone so the global stylesheet loads", () => {
    expect(conf.app.security.dangerousDisableAssetCspModification).toContain("style-src");
    expect(directive("style-src")).toContain("'unsafe-inline'");
  });

  it("keeps script hashing on and inline scripts off", () => {
    const off = conf.app.security.dangerousDisableAssetCspModification;
    expect(off === true || off.includes("script-src")).toBe(false);
    expect(directive("script-src")).not.toContain("'unsafe-inline'");
  });
});

describe("glyph presentation", () => {
  it("asks for text-style symbols, not colour emoji", () => {
    expect(CSS).toContain("font-variant-emoji:text");
    expect(readFileSync(new URL("../../index.html", import.meta.url), "utf8")).toContain("font-variant-emoji: text");
  });
});
