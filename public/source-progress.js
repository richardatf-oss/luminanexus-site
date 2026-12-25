// Store each card independently. Writing one card must never replace a
// different card's state in another tab. Legacy v1 snapshot is read only:
// explicit false entries prevent old marks from resurfacing after undo/reset.
export const legacyProgressKey = 'luminanexus-source-library-progress-v1';
export const cardProgressPrefix = 'luminanexus-source-library-card-v2:';
export function createSourceProgress(getStorage, cardIds) {
  const ids = [...new Set(cardIds)];
  const state = new Map(ids.map(id => [id, false]));
  const unsaved = new Map();
  let readFailed = false, malformed = false;

  function refresh() {
    try {
      const storage = getStorage();
      const next = new Map();
      let legacy;
      let bad = false;
      for (const id of ids) {
        const raw = storage.getItem(cardProgressPrefix + id);
        if (raw === 'true' || raw === 'false') {
          next.set(id, raw === 'true');
        } else if (raw === null) {
          if (legacy === undefined) {
            try {
              legacy = JSON.parse(storage.getItem(legacyProgressKey) ?? '{}');
              if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) throw Error('Malformed progress');
            } catch {
              legacy = {};
              bad = true;
            }
          }
          if (Object.hasOwn(legacy,id) && typeof legacy[id] !== 'boolean') bad = true;
          next.set(id, Object.hasOwn(legacy,id) && legacy[id] === true);
        } else {
          // Retain the last understood value, rather than rewriting unreadable
          // data on page load. A deliberate mark or reset can repair this card.
          bad = true;
          next.set(id, state.get(id));
        }
      }
      for (const [id, value] of next) if (!unsaved.has(id)) state.set(id,value);
      readFailed = false;
      malformed = bad;
    } catch {
      // Storage can be unavailable even when accessing window.localStorage.
      // Keep the visible and unsaved state rather than fabricate zero progress.
      readFailed = true;
    }
  }

  function write(id, desired) {
    if (!state.has(id) || typeof desired !== 'boolean') throw Error('Invalid progress card or value');
    state.set(id, desired);
    try {
      getStorage().setItem(cardProgressPrefix+id,String(desired));
      unsaved.delete(id);
    } catch {
      unsaved.set(id,desired);
    }
    return !unsaved.has(id);
  }
  function set(id, desired) {
    const ok = write(id,desired);
    refresh();
    return ok;
  }
  function reset() {
    for (const id of ids) write(id,false);
    refresh();
    return unsaved.size === 0;
  }
  refresh();
  return {
    isExplored: id => state.get(id) === true,
    refresh, set, reset,
    get status() { return { readFailed, malformed, unsaved: unsaved.size }; },
  };
}
