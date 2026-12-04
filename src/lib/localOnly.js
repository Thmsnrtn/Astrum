// ═══════════════════════════════════════════════════════════════════════
// LOCAL-ONLY KEYS — the fence around what never leaves this device
// ═══════════════════════════════════════════════════════════════════════
// The repository is public and the practice record syncs and exports; the
// owner's library is copyrighted and personal. Anything derived from the
// library (astrum_lib*), plus device identity and the bulky IndexedDB-only
// stores, must never ride a sync envelope, a backup file, or an import —
// in either direction, so a peer or an imported file cannot inject them.
// See docs/mac/architecture-library.md §9.
//
// Pure, no imports: storage.js, backup.js and the sync core all use it.

const LOCAL_ONLY = /^astrum_(lib|photo_|vec_|ring_|sync_dirhandle|device_id|lamport)/;

// Never exported, synced, merged or imported.
export function isLocalOnlyKey(key) {
  return typeof key === "string" && LOCAL_ONLY.test(key);
}

// Lives in IndexedDB only and must never be swept into localStorage on
// boot: library data, photos, embedding vectors, the backup ring and the
// sync folder handle are large or non-string. Device id and lamport are
// local-only too, but they are small strings that SHOULD be restored after
// an eviction, so they are deliberately not in this set.
const IDB_ONLY = /^astrum_(lib|photo_|vec_|ring_|sync_dirhandle)/;

export function isIdbOnlyKey(key) {
  return typeof key === "string" && IDB_ONLY.test(key);
}
