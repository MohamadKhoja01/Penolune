// Multi-project storage. Every project is one record in the IndexedDB `Projects` store keyed by its
// own project.id (proj_xxx). A lightweight index in the `Meta` store lists all projects with just
// the metadata the "My Projects" screen needs (name, kind, updatedAt, small thumbnail) so the
// gallery renders instantly without deserializing every full project. `current` points at the
// project to reopen on the next launch.
import { saveProjectDB, loadProjectDB, deleteProjectDB, saveMeta, loadMeta } from '../engine/db.js';

const LEGACY_KEY = 'scribestudio.project.v1'; // the old single-slot key, migrated once on first run
const INDEX_KEY = 'index';
const CURRENT_KEY = 'current';

export async function getIndex() {
  return (await loadMeta(INDEX_KEY).catch(() => null)) || [];
}
export async function getCurrentId() {
  return await loadMeta(CURRENT_KEY).catch(() => null);
}
export async function setCurrentId(id) {
  await saveMeta(CURRENT_KEY, id);
}

// Persist a project (full JSON) and refresh its index entry. Called on every autosave, so it stays
// cheap: one Projects put + one small index put. The saved project is also marked current.
export async function saveProject(projJSON, thumb) {
  const id = projJSON.id;
  await saveProjectDB(id, projJSON);
  const list = await getIndex();
  const prev = list.find((e) => e.id === id);
  const entry = {
    id,
    name: projJSON.name,
    kind: projJSON.kind,
    scenes: projJSON.scenes?.length || 0,
    updatedAt: Date.now(),
    thumb: thumb || prev?.thumb || null, // keep the last good thumbnail if none supplied this time
  };
  await saveMeta(INDEX_KEY, [entry, ...list.filter((e) => e.id !== id)]);
  await setCurrentId(id);
}

export async function loadProject(id) {
  return await loadProjectDB(id).catch(() => null);
}

export async function deleteProject(id) {
  await deleteProjectDB(id).catch(() => {});
  const list = (await getIndex()).filter((e) => e.id !== id);
  await saveMeta(INDEX_KEY, list);
  const cur = await getCurrentId();
  if (cur === id) await setCurrentId(list[0]?.id || null);
  return list;
}

// Wipe every saved project in one shot: delete each Projects record, clear its rolling backup ring,
// then empty the index and drop the current pointer. The in-memory project the app currently holds
// is untouched here — the caller is expected to start a fresh project so a stale autosave can't
// silently re-register a just-deleted project.
export async function deleteAllProjects() {
  const list = await getIndex();
  for (const e of list) {
    await deleteProjectDB(e.id).catch(() => {});
    await saveMeta(`backups:${e.id}`, []).catch(() => {}); // clear that project's backup snapshots
  }
  await saveMeta(INDEX_KEY, []);
  await setCurrentId(null);
}

// ── Periodic backups ─────────────────────────────────────────────────────────────────────────
// A rolling ring of recent snapshots per project (newest first, capped), so a fatal mistake can be
// rolled back even after autosave has overwritten the main record. Stored under backups:<id>.
const MAX_BACKUPS = 10;
export async function pushBackup(projJSON) {
  if (!projJSON?.id) return;
  const key = `backups:${projJSON.id}`;
  const list = (await loadMeta(key).catch(() => null)) || [];
  // Skip if the newest backup is byte-identical (nothing changed since last tick).
  const snap = JSON.stringify(projJSON);
  if (list[0] && JSON.stringify(list[0].data) === snap) return;
  list.unshift({ ts: Date.now(), data: projJSON });
  await saveMeta(key, list.slice(0, MAX_BACKUPS));
}
export async function getBackups(id) {
  return (await loadMeta(`backups:${id}`).catch(() => null)) || [];
}

export async function renameProject(id, name) {
  const list = await getIndex();
  const e = list.find((x) => x.id === id);
  if (e) { e.name = name; await saveMeta(INDEX_KEY, list); }
  const rec = await loadProject(id);
  if (rec) { rec.name = name; await saveProjectDB(id, rec); }
}

// Resolve the project to open at launch: the last-current one, else migrate the legacy single slot,
// else null (a genuinely fresh install → the studio chooser runs). Migration registers the old
// project as the first entry so nothing is ever lost when the multi-project store lands.
export async function resolveInitialProject() {
  const curId = await getCurrentId();
  if (curId) {
    const data = await loadProject(curId);
    if (data) return data;
  }
  // First run on the new store, or current pointer dangling: adopt any legacy project.
  try {
    const legacy = await loadProjectDB(LEGACY_KEY);
    if (legacy) {
      const data = typeof legacy === 'string' ? JSON.parse(legacy) : legacy;
      if (data && data.id) {
        await saveProject(data, null); // registers it + sets current
        return data;
      }
    }
  } catch { /* no legacy project */ }
  // Adopt the most recent indexed project if the current pointer was lost but projects exist.
  const list = await getIndex();
  if (list.length) return await loadProject(list[0].id);
  return null;
}
