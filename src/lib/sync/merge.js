// ═══════════════════════════════════════════════════════════════════════
// SYNC MERGE CORE — pure, deterministic, convergent
// ═══════════════════════════════════════════════════════════════════════
// The whole sync protocol is: read the peers' snapshots, fold them into
// local with this module, write your own snapshot. Everything here is a
// pure function of its inputs — no I/O, no Date.now(), no imports — so the
// three properties that make sync trustworthy are testable:
//   idempotent   merge(a, a) changes nothing
//   commutative  merge(merge(a,b),c) ≡ merge(merge(a,c),b)  (record-wise)
//   convergent   any exchange order reaches the same state
//
// Conflict rule: per-record last-writer-wins by (updatedAt ?? createdAt),
// ties broken deterministically by (envelope lamport, deviceId, id).
// Deletions travel as tombstones {store, id, deletedAt}; a tombstone beats
// a record unless the record was edited after the deletion (edit-undeletes).
// A snapshot: { deviceId, lamport, data: {storeKey: rawJSONString},
//               meta: {storeKey: lastWriteISO}, tombstones: [...] }.

const EPOCH = "1970-01-01T00:00:00.000Z";

export function recordStamp(rec) {
  return rec?.updatedAt || rec?.createdAt || EPOCH;
}

// Total order over two candidate versions of the same record.
export function recordWins(a, b, ctxA = {}, ctxB = {}) {
  const ka = [recordStamp(a), ctxA.lamport ?? 0, ctxA.deviceId ?? "", String(a?.id ?? "")];
  const kb = [recordStamp(b), ctxB.lamport ?? 0, ctxB.deviceId ?? "", String(b?.id ?? "")];
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] < kb[i]) return b;
    if (ka[i] > kb[i]) return a;
  }
  return a; // identical keys → keep local
}

// Tombstone set for one store: Map id → deletedAt (latest wins).
export function tombstoneMap(tombstones, storeKey) {
  const m = new Map();
  for (const t of tombstones || []) {
    if (t.store !== storeKey || t.id == null) continue;
    const prev = m.get(t.id);
    if (!prev || t.deletedAt > prev) m.set(t.id, t.deletedAt || EPOCH);
  }
  return m;
}

// Merge two record arrays (id-keyed union + per-id LWW + tombstones).
export function mergeRecords(localArr, remoteArr, tombs, ctxL = {}, ctxR = {}) {
  const byId = new Map();
  for (const r of localArr || []) if (r && r.id != null) byId.set(r.id, { rec: r, ctx: ctxL });
  for (const r of remoteArr || []) {
    if (!r || r.id == null) continue;
    const cur = byId.get(r.id);
    byId.set(r.id, cur ? (recordWins(cur.rec, r, cur.ctx, ctxR) === cur.rec ? cur : { rec: r, ctx: ctxR })
                       : { rec: r, ctx: ctxR });
  }
  const merged = [];
  for (const [id, { rec }] of byId) {
    const deletedAt = tombs?.get?.(id);
    if (deletedAt != null && recordStamp(rec) <= deletedAt) continue; // delete holds unless edited after
    merged.push(rec);
  }
  // Deterministic order: newest first, id tiebreak (stable across devices).
  const cmp = (a, b) => (recordStamp(b) + String(b.id)).localeCompare(recordStamp(a) + String(a.id));
  merged.sort(cmp);
  // changed = merged differs from local AS IT STANDS (unfiltered): a newly
  // arrived tombstone that removes a local record IS a change and must be
  // persisted — comparing against tombstone-filtered local would swallow
  // pure deletions until some unrelated edit flushed them.
  const changed = JSON.stringify(merged) !== JSON.stringify([...(localArr || [])].sort(cmp));
  return { merged, changed };
}

// Merge one store's raw string value. Arrays merge record-wise; everything
// else (profile, prefs objects) is whole-value LWW by the meta timestamps.
// An unparseable remote never harms local.
export function mergeStoreValue(storeKey, localRaw, remoteRaw, { localMeta, remoteMeta, tombstones, ctxL, ctxR }) {
  if (remoteRaw == null) return { value: localRaw, changed: false };
  let remoteParsed;
  try { remoteParsed = JSON.parse(remoteRaw); } catch { return { value: localRaw, changed: false, corrupt: true }; }
  let localParsed = null;
  if (localRaw != null) { try { localParsed = JSON.parse(localRaw); } catch { localParsed = null; } }

  if (Array.isArray(remoteParsed) || Array.isArray(localParsed)) {
    const tombs = tombstoneMap(tombstones, storeKey);
    const { merged, changed } = mergeRecords(
      Array.isArray(localParsed) ? localParsed : [],
      Array.isArray(remoteParsed) ? remoteParsed : [],
      tombs, ctxL, ctxR);
    // Semantic no-op keeps localRaw byte-identical (idempotence: a resort
    // alone is not a change worth writing or reporting).
    if (!changed) return { value: localRaw ?? JSON.stringify(merged), changed: localRaw == null && merged.length > 0 };
    return { value: JSON.stringify(merged), changed: true };
  }
  // Whole-value LWW for non-arrays.
  if (localRaw == null) return { value: remoteRaw, changed: true };
  const lm = localMeta?.[storeKey] || EPOCH, rm = remoteMeta?.[storeKey] || EPOCH;
  if (rm > lm) return { value: remoteRaw, changed: remoteRaw !== localRaw };
  if (rm < lm) return { value: localRaw, changed: false };
  // equal stamps: deterministic device tiebreak
  const win = (ctxR.deviceId ?? "") > (ctxL.deviceId ?? "") ? remoteRaw : localRaw;
  return { value: win, changed: win !== localRaw };
}

// Union of tombstone lists, keyed by store+id, latest deletedAt wins.
export function mergeTombstones(a, b) {
  const m = new Map();
  for (const t of [...(a || []), ...(b || [])]) {
    if (!t || t.id == null || !t.store) continue;
    const k = t.store + "\u0000" + t.id;
    const prev = m.get(k);
    if (!prev || (t.deletedAt || EPOCH) > (prev.deletedAt || EPOCH)) m.set(k, t);
  }
  return [...m.values()].sort((x, y) => (x.store + x.id).localeCompare(y.store + y.id));
}

// Fold one remote snapshot into local. Returns the next local snapshot and
// what changed. Sync-internal keys are never merged as stores.
import { isLocalOnlyKey } from "../localOnly.js"; // pure predicate; keeps this module I/O-free
const SKIP = new Set(["astrum_tombstones", "astrum_device_id", "astrum_sync_state"]);

export function mergeSnapshot(local, remote) {
  const tombstones = mergeTombstones(local.tombstones, remote.tombstones);
  const ctxL = { lamport: local.lamport ?? 0, deviceId: local.deviceId ?? "" };
  const ctxR = { lamport: remote.lamport ?? 0, deviceId: remote.deviceId ?? "" };
  const data = { ...local.data };
  const meta = { ...local.meta };
  const changedStores = [];
  const keys = new Set([...Object.keys(local.data || {}), ...Object.keys(remote.data || {})]);
  for (const key of keys) {
    if (SKIP.has(key) || isLocalOnlyKey(key)) continue;
    const r = mergeStoreValue(key, local.data?.[key] ?? null, remote.data?.[key] ?? null,
      { localMeta: local.meta, remoteMeta: remote.meta, tombstones, ctxL, ctxR });
    if (r.value != null) data[key] = r.value;
    if (r.changed) {
      changedStores.push(key);
      const lm = local.meta?.[key] || EPOCH, rm = remote.meta?.[key] || EPOCH;
      meta[key] = lm > rm ? lm : rm;
    }
  }
  const tombChanged = JSON.stringify(tombstones) !== JSON.stringify(mergeTombstones(local.tombstones, []));
  return {
    snapshot: { ...local, data, meta, tombstones },
    changedStores,
    changed: changedStores.length > 0 || tombChanged,
  };
}
