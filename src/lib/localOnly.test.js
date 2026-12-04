// The fence around library and device-local keys: they never enter the
// registry, a backup, a sync envelope, a merge, or an import.
import { describe, it, expect, beforeEach } from "vitest";
import "fake-indexeddb/auto";

const backing = new Map();
globalThis.localStorage = {
  getItem: k => (backing.has(k) ? backing.get(k) : null),
  setItem: (k, v) => backing.set(k, String(v)),
  removeItem: k => backing.delete(k),
};

const { isLocalOnlyKey, isIdbOnlyKey } = await import("./localOnly.js");
const { STORAGE_KEYS, initDurable } = await import("./storage.js");
const { exportAll, importAll } = await import("./backup.js");
const { mergeSnapshot } = await import("./sync/merge.js");
const { buildSyncEnvelope } = await import("./sync/engine.js");
const { idbSet } = await import("./durable.js");

beforeEach(() => backing.clear());

describe("local-only keys", () => {
  it("classifies library, photo, vector, ring and device keys", () => {
    for (const k of ["astrum_lib", "astrum_lib_pins", "astrum_library_roots", "astrum_photo_1", "astrum_vec_m_h",
      "astrum_ring_astrum-autobackup-mon.json", "astrum_sync_dirhandle", "astrum_device_id", "astrum_lamport"]) {
      expect(isLocalOnlyKey(k)).toBe(true);
    }
    for (const k of ["astrum_journal", "astrum_profile", "astrum_knowledge", "astrum_sync_state", "other"]) {
      expect(isLocalOnlyKey(k)).toBe(false);
    }
    expect(isIdbOnlyKey("astrum_device_id")).toBe(false);
    expect(isIdbOnlyKey("astrum_lamport")).toBe(false);
    expect(isIdbOnlyKey("astrum_lib_index")).toBe(true);
  });

  it("no registered storage key is a library key", () => {
    expect(STORAGE_KEYS.filter(k => /^astrum_lib/.test(k))).toEqual([]);
    expect(STORAGE_KEYS.filter(isLocalOnlyKey)).toEqual([]);
  });

  it("export and the sync envelope never carry them", () => {
    backing.set("astrum_journal", "[]");
    backing.set("astrum_lib_pins", '[{"t":"secret"}]');
    expect(Object.keys(JSON.parse(exportAll()).data)).toEqual(["astrum_journal"]);
    expect(Object.keys(buildSyncEnvelope().data).some(isLocalOnlyKey)).toBe(false);
  });

  it("import cannot inject them, merging or replacing", () => {
    const file = JSON.stringify({ app: "astrum", schema: 1, data: {
      astrum_lib_pins: '[{"id":1}]', astrum_lamport: "999", astrum_photo_x: "data:", astrum_journal: '[{"id":1}]' } });
    for (const merge of [true, false]) {
      backing.clear();
      importAll(file, { merge });
      expect(backing.has("astrum_lib_pins")).toBe(false);
      expect(backing.has("astrum_photo_x")).toBe(false);
      expect(backing.get("astrum_lamport")).not.toBe("999");
      expect(backing.has("astrum_journal")).toBe(true);
    }
  });

  it("a peer snapshot cannot inject them", () => {
    const r = mergeSnapshot(
      { deviceId: "a", lamport: 1, data: {}, meta: {}, tombstones: [] },
      { deviceId: "b", lamport: 2, data: { astrum_lib_pins: '[{"id":1}]', astrum_journal: '[{"id":1}]' }, meta: {}, tombstones: [] });
    expect(r.snapshot.data.astrum_lib_pins).toBeUndefined();
    expect(r.changedStores).toEqual(["astrum_journal"]);
  });

  it("boot does not sweep IndexedDB-only stores into localStorage, but restores device identity", async () => {
    await idbSet("astrum_lib_index", "x");
    await idbSet("astrum_photo_1", "data:");
    await idbSet("astrum_vec_m_h", [0.1]);
    await idbSet("astrum_ring_slot", "{}");
    await idbSet("astrum_device_id", "dev-1");
    await idbSet("astrum_journal", "[]");
    await initDurable();
    expect(backing.has("astrum_lib_index")).toBe(false);
    expect(backing.has("astrum_photo_1")).toBe(false);
    expect(backing.has("astrum_vec_m_h")).toBe(false);
    expect(backing.has("astrum_ring_slot")).toBe(false);
    expect(backing.get("astrum_device_id")).toBe("dev-1");
    expect(backing.get("astrum_journal")).toBe("[]");
  });
});
