(() => {
  const latestKey = 'luminanexus-learning-place-v1';
  const prefix = 'luminanexus-learning-place-v2:';
  const tracks = Object.freeze(['Aleph', 'Bet', 'Gimel']);
  const keyFor = track => prefix + track.toLowerCase();

  function valid(value, track, limits = {}) {
    if (!value || !tracks.includes(value.track) || (track && value.track !== track)
        || !Number.isInteger(value.lesson) || value.lesson < 1
        || value.lesson > (limits[value.track.toLowerCase()] ?? 10000)
        || typeof value.title !== 'string') return null;
    return { track: value.track, lesson: value.lesson, title: value.title.slice(0, 160),
      openedAt: Number.isFinite(value.openedAt) && value.openedAt >= 0 ? value.openedAt : 0 };
  }
  function read(storage, key, track, limits) {
    try { return valid(JSON.parse(storage.getItem(key)), track, limits); }
    catch { return null; }
  }
  function snapshot(storage, limits = {}) {
    const legacy = read(storage, latestKey, null, limits);
    const places = Object.create(null);
    for (const track of tracks) {
      // The old key remains the last-opened pointer, including a still-open old version of the site.
      const saved = legacy?.track === track ? legacy : read(storage, keyFor(track), track, limits);
      if (saved) places[track] = saved;
    }
    const latest = legacy || Object.values(places).sort((a,b) => b.openedAt - a.openedAt)[0] || null;
    return { places, latest };
  }
  function remember(storage, place, now = Date.now()) {
    const entry = valid({ ...place, openedAt: now });
    if (!entry) return false;
    try {
      // Preserve the student's one legacy saved place before writing another track.
      const prior = read(storage, latestKey);
      if (prior && prior.track !== entry.track) {
        const previousTrack = read(storage, keyFor(prior.track), prior.track);
        // Old tabs may have written a newer legacy place without updating the per-track record.
        if (!previousTrack || previousTrack.lesson !== prior.lesson || previousTrack.title !== prior.title)
          storage.setItem(keyFor(prior.track), JSON.stringify(prior));
      }
      storage.setItem(keyFor(entry.track), JSON.stringify(entry));
      storage.setItem(latestKey, JSON.stringify(entry));
      return true;
    } catch { return false; }
  }
  function clear(storage) {
    let success = true;
    for (const key of [latestKey, ...tracks.map(keyFor)]) {
      try { storage.removeItem(key); } catch { success = false; }
    }
    return success;
  }
  function isPlaceKey(key) {
    return key === null || key === latestKey || tracks.some(track => key === keyFor(track));
  }
  globalThis.LuminaLearningPlaces = Object.freeze({ snapshot, remember, clear, isPlaceKey });
})();
