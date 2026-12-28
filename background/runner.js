/* global addEventListener, CapacitorKV, CapacitorNotifications, fetch */
/**
 * Kolejkomat — Capacitor Background Runner task.
 *
 * Runs in a headless JS context (no DOM, no IndexedDB). The app pushes a compact
 * copy of watched searches/places here with the `syncConfig` event (see
 * src/app/core/notifications/background-sync.service.ts). Once a day the OS fires
 * `checkWatches`: we fetch the NFZ API, compare with the previous snapshot using
 * the same rules as src/app/core/notifications/compare.ts and notify on drops.
 *
 * Copied to the web bundle as runners/runner.js (angular.json assets).
 */

var BASE = 'https://apinfz.nfz.gov.pl/app-itl-api-pcus';
var UA = 'Kolejkomat/1.0 (Android; background check; unofficial NFZ waiting times app)';
var CONFIG_KEY = 'config';
var STATE_KEY = 'state';
/** Same as STALE_AFTER_DAYS in src/app/core/util/freshness.ts. */
var STALE_AFTER_DAYS = 30;

function readJson(key, fallback) {
  try {
    var v = CapacitorKV.get(key);
    return v && v.value ? JSON.parse(v.value) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJson(key, value) {
  CapacitorKV.set(key, JSON.stringify(value));
}

/** Same as parsePcus() for the common "N dni / tygodni / miesięcy" texts. */
function parseDays(pcus, applicable) {
  if (applicable === false || !pcus) return null;
  var t = String(pcus).toLowerCase().replace(',', '.');
  var m = t.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|do)\s*(\d+(?:\.\d+)?))?\s*([a-ząćęłńóśźż]+)?/);
  if (!m) return null;
  var v = Math.max(parseFloat(m[1]), m[2] ? parseFloat(m[2]) : 0);
  var u = m[3] || 'dni';
  var mult = /^(dz|dni|dnia|dzień|d)/.test(u) ? 1 : /^ty/.test(u) ? 7 : /^(m|mies)/.test(u) ? 30 : /^(rok|lat|roku)/.test(u) ? 365 : null;
  return mult === null ? null : Math.round(v * mult);
}

/** Same rule as significantDrop() in compare.ts. */
function significantDrop(prev, curr, t) {
  if (prev === null || prev === undefined || curr === null || curr === undefined) return false;
  if (curr >= prev) return false;
  var diff = prev - curr;
  var pct = prev === 0 ? 0 : (diff / prev) * 100;
  return diff >= t.days && pct >= t.percent;
}

/** Same rule as nextReference() in compare.ts: follows increases, moves down only when notified. */
function nextReference(ref, curr, notified) {
  if (curr === null || curr === undefined) return ref;
  if (ref === null || ref === undefined || notified || curr > ref) return curr;
  return ref;
}

/** Same rule as addHistoryPoint() in history.ts: one point per calendar day, at most 90. */
function addHistoryPoint(history, point) {
  var d = new Date(point.at);
  var key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
  var rest = (history || []).filter(function (p) {
    var q = new Date(p.at);
    return q.getFullYear() + '-' + q.getMonth() + '-' + q.getDate() !== key;
  });
  rest.push(point);
  rest.sort(function (a, b) {
    return a.at - b.at;
  });
  return rest.slice(-90);
}

/** The stored reference, or the last check for watches saved before references existed. */
function referenceOf(stored, fallbackDays) {
  return stored !== undefined ? stored : fallbackDays === undefined ? null : fallbackDays;
}

/** Same rule as isStale() in freshness.ts: forecast older than STALE_AFTER_DAYS. */
function isStale(iso, now) {
  var m = iso && String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return false;
  var at = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  var t = new Date(now);
  var today = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((today - at) / 86400000) > STALE_AFTER_DAYS;
}

function haversineKm(a, b) {
  var toRad = function (d) {
    return (d * Math.PI) / 180;
  };
  var dLat = toRad(b[0] - a[0]);
  var dLng = toRad(b[1] - a[1]);
  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function hashId(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 1) % 2147483000 || 1;
}

function getJson(path) {
  return fetch(BASE + path, { method: 'GET', headers: { Accept: 'application/json', 'User-Agent': UA } }).then(function (r) {
    if (r.status >= 400) {
      return r
        .json()
        .catch(function () {
          return null;
        })
        .then(function (body) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          err.body = body;
          throw err;
        });
    }
    return r.json();
  });
}

/** Same rule as isQueueGone() in request-queue.ts: NFZ code 1200051 ("no such id") or 404. */
function isQueueGone(e) {
  if (!e || !e.status) return false;
  if (e.status === 404) return true;
  var errors = (e.body && e.body.errors) || [];
  return (
    e.status === 400 &&
    errors.some(function (x) {
      return x && x['error-code'] === 1200051;
    })
  );
}

function sleep(ms) {
  return new Promise(function (r) {
    setTimeout(r, ms);
  });
}

function prettify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/(^|\s)(\S)/g, function (_, sp, ch) {
      return sp + ch.toUpperCase();
    });
}

async function checkSearch(w, cfg, state, notifications) {
  var items = [];
  for (var i = 0; i < w.paths.length; i++) {
    try {
      var res = await getJson(w.paths[i]);
      (res.data || []).forEach(function (d) {
        if (w.benefits.indexOf(d.attributes.benefit) === -1) return;
        items.push(d);
      });
    } catch (e) {
      /* skip page */
    }
    await sleep(400); // polite to the API
  }
  if (!items.length) return;

  var inRadius = items.filter(function (d) {
    if (!w.center || w.radiusKm === null) return true;
    var a = d.attributes;
    var c = typeof a.latitude === 'number' && typeof a.longitude === 'number' ? [a.latitude, a.longitude] : w.coords[d.id];
    return c ? haversineKm(w.center, c) <= w.radiusKm : false;
  });

  // like bestResult(): fresh forecasts win over outdated ones (see freshness.ts)
  var best = null;
  var now = Date.now();
  inRadius.forEach(function (d) {
    var dates = d.attributes.dates || {};
    var days = parseDays(dates.pcus, dates.applicable);
    if (days === null) return;
    var stale = isStale(dates['date-situation-as-at'], now);
    if (best === null || (best.stale && !stale) || (best.stale === stale && days < best.days)) best = { days: days, id: d.id, name: d.attributes.provider, stale: stale };
  });
  if (!best) return;

  var prev = state.searches[w.id] || w.last;
  var stored = state.searches[w.id] && state.searches[w.id].refDays !== undefined ? state.searches[w.id].refDays : w.refDays;
  var ref = referenceOf(stored, prev ? prev.days : null);
  var isNewPlace = prev && prev.queueIds && prev.queueIds.indexOf(best.id) === -1 && (ref === null || best.days < ref);
  var notified = !!prev && (significantDrop(ref, best.days, cfg.thresholds) || !!isNewPlace);
  if (notified) {
    notifications.push({
      id: hashId('watch:' + w.id),
      title: w.label + ': krótszy termin',
      body: w.label + ' ' + w.where + ': teraz ok. ' + best.days + ' dni' + (ref !== null ? ' (było ' + ref + ')' : '') + ' · ' + prettify(best.name),
      channelId: 'waits',
      extra: { route: '/place/' + best.id },
    });
  }
  var oldHistory = state.searches[w.id] ? state.searches[w.id].history : [];
  state.searches[w.id] = {
    refDays: prev ? nextReference(ref, best.days, notified) : best.days,
    history: addHistoryPoint(oldHistory, { at: Date.now(), days: best.days }),
    at: Date.now(),
    days: best.days,
    queueId: best.id,
    placeName: prettify(best.name),
    queueIds: inRadius.map(function (d) {
      return d.id;
    }),
    count: inRadius.length,
  };
}

async function checkPlace(p, cfg, state, notifications) {
  try {
    var res = await getJson('/queues/' + encodeURIComponent(p.id) + '?format=json&api-version=1.4');
    var a = res.data && res.data.attributes;
    if (!a) return;
    var days = parseDays(a.dates && a.dates.pcus, a.dates && a.dates.applicable);
    var prevDays = state.places[p.id] !== undefined ? state.places[p.id].days : p.lastDays;
    var stored = state.places[p.id] && state.places[p.id].refDays !== undefined ? state.places[p.id].refDays : p.refDays;
    var ref = referenceOf(stored, prevDays);
    var notified = significantDrop(ref, days, cfg.thresholds);
    if (notified) {
      notifications.push({
        id: hashId('place:' + p.id),
        title: 'Krótszy termin w obserwowanej placówce',
        body: p.label + ', ' + p.benefit.toLowerCase() + ': teraz ok. ' + days + ' dni (było ' + ref + ')',
        channelId: 'waits',
        extra: { route: '/place/' + p.id },
      });
    }
    state.places[p.id] = {
      at: Date.now(),
      days: days,
      refDays: nextReference(ref, days, notified),
      history: addHistoryPoint(state.places[p.id] ? state.places[p.id].history : [], { at: Date.now(), days: days }),
    };
  } catch (e) {
    // the queue is no longer published: the app shows it on the watch; otherwise offline/API error, try next time
    if (isQueueGone(e)) {
      var old = state.places[p.id] || {};
      state.places[p.id] = { at: Date.now(), days: old.days !== undefined ? old.days : p.lastDays, refDays: old.refDays, history: old.history || [], gone: true };
    }
  }
  await sleep(400);
}

/** App → runner: store the latest watches. Replaces runner state for removed watches. */
addEventListener('syncConfig', function (resolve, reject, args) {
  try {
    var cfg = (args && args.config) || null;
    if (cfg) {
      writeJson(CONFIG_KEY, cfg);
      var state = readJson(STATE_KEY, { searches: {}, places: {} });
      var keepS = {};
      cfg.searches.forEach(function (w) {
        // the app just checked: its snapshot is the freshest baseline
        // background checks the app has not merged yet stay; merging twice is harmless (one point per day)
        var oldS = state.searches[w.id] || {};
        if (w.last) keepS[w.id] = { at: Date.now(), days: w.last.days, queueId: w.last.queueId, queueIds: w.last.queueIds, refDays: w.refDays, history: oldS.history || [] };
        else if (state.searches[w.id]) keepS[w.id] = state.searches[w.id];
      });
      var keepP = {};
      cfg.places.forEach(function (p) {
        keepP[p.id] = { at: Date.now(), days: p.lastDays, refDays: p.refDays, history: (state.places[p.id] || {}).history || [] };
      });
      writeJson(STATE_KEY, { searches: keepS, places: keepP, lastRunAt: state.lastRunAt || null });
    }
    resolve();
  } catch (e) {
    reject(e);
  }
});

/** App → runner: read snapshots made in the background (to avoid double notifications). */
addEventListener('getState', function (resolve, reject) {
  try {
    resolve(readJson(STATE_KEY, { searches: {}, places: {} }));
  } catch (e) {
    reject(e);
  }
});

/** OS → runner: the periodic task (configured in capacitor.config.ts, once a day). */
addEventListener('checkWatches', async function (resolve, reject) {
  try {
    var cfg = readJson(CONFIG_KEY, null);
    var state = readJson(STATE_KEY, { searches: {}, places: {} });
    // the app shows this to tell whether the OS still lets the daily check run
    state.lastRunAt = Date.now();
    if (!cfg || !cfg.enabled || (!cfg.searches.length && !cfg.places.length)) {
      writeJson(STATE_KEY, state);
      resolve();
      return;
    }
    var notifications = [];
    for (var i = 0; i < cfg.searches.length; i++) await checkSearch(cfg.searches[i], cfg, state, notifications);
    for (var j = 0; j < cfg.places.length; j++) await checkPlace(cfg.places[j], cfg, state, notifications);
    writeJson(STATE_KEY, state);
    if (notifications.length) CapacitorNotifications.schedule(notifications);
    resolve();
  } catch (e) {
    reject(e);
  }
});
