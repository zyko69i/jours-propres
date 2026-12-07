(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JP = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var COMMANDS = [
    "Appelle quelqu'un.",
    'Sors marcher dix minutes.',
    "Bois un verre d'eau.",
    'Douche froide, maintenant.',
    'Mange quelque chose de vrai.',
    'Change de pièce.',
    'Ouvre la fenêtre. Reste devant.',
    'Pose le téléphone et sors.'
  ];

  var TRIGGERS = [
    { id: 'stress', label: 'Stress' },
    { id: 'ennui', label: 'Ennui' },
    { id: 'soiree', label: 'Soirée' },
    { id: 'manque', label: 'Manque' },
    { id: 'autre', label: 'Autre' }
  ];

  var MONTHS = [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
  ];

  var WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  var WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  function defaultSettings() {
    return {
      eurPerGram: 8,
      gramsPerJoint: 0.115,
      gramsPerDay: 1,
      packPrice: 13,
      packSize: 20,
      cigsPerDay: 20,
      bookletPrice: 1.25,
      bookletSize: 32,
      feuillesDaily: 1.3
    };
  }

  function num(value, fallback) {
    if (typeof value === 'string') value = value.replace(/\s/g, '').replace(',', '.').trim();
    var n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clampSettings(input) {
    var d = defaultSettings();
    var s = Object.assign({}, d, input || {});
    s.eurPerGram = Math.max(0, num(s.eurPerGram, d.eurPerGram));
    s.gramsPerJoint = Math.max(0, num(s.gramsPerJoint, d.gramsPerJoint));
    s.gramsPerDay = Math.max(0, num(s.gramsPerDay, d.gramsPerDay));
    s.packPrice = Math.max(0, num(s.packPrice, d.packPrice));
    s.packSize = Math.max(1, Math.round(num(s.packSize, d.packSize)));
    s.cigsPerDay = Math.max(0, num(s.cigsPerDay, d.cigsPerDay));
    s.bookletPrice = Math.max(0, num(s.bookletPrice, d.bookletPrice));
    s.bookletSize = Math.max(1, Math.round(num(s.bookletSize, d.bookletSize)));
    s.feuillesDaily = Math.max(0, num(s.feuillesDaily, d.feuillesDaily));
    return s;
  }

  function portionsCents(settings) {
    var s = clampSettings(settings);
    var cannabis = Math.round(s.gramsPerDay * s.eurPerGram * 100);
    var clopes = Math.round((s.cigsPerDay * s.packPrice * 100) / s.packSize);
    var feuilles = Math.round(s.feuillesDaily * 100);
    return {
      cannabis: cannabis,
      clopes: clopes,
      feuilles: feuilles,
      total: cannabis + clopes + feuilles
    };
  }

  function scaleSettingsToTotal(settings, totalEuros) {
    var s = clampSettings(settings);
    var target = Math.max(0, Math.round(num(totalEuros, 0) * 100));
    var current = portionsCents(s).total;
    if (target === current) return s;
    if (current === 0) {
      s.gramsPerDay = 0;
      s.cigsPerDay = 0;
      s.feuillesDaily = target / 100;
      return clampSettings(s);
    }
    var ratio = target / current;
    s.gramsPerDay *= ratio;
    s.cigsPerDay *= ratio;
    s.feuillesDaily *= ratio;
    s = clampSettings(s);
    return forceTotal(s, target);
  }

  function forceTotal(settings, target) {
    var s = clampSettings(settings);
    var p = portionsCents(s);
    var drift = target - p.total;
    if (drift === 0) return s;
    s.feuillesDaily = Math.max(0, (p.feuilles + drift) / 100);
    s = clampSettings(s);
    p = portionsCents(s);
    drift = target - p.total;
    if (drift === 0) return s;
    if (s.eurPerGram > 0) {
      s.gramsPerDay = Math.max(0, p.cannabis + drift) / (s.eurPerGram * 100);
    }
    return clampSettings(s);
  }

  function emptyDay() {
    return {
      cannabis: false,
      clopes: false,
      feuilles: false,
      mood: 3,
      trigger: null,
      jointMode: false,
      joints: 0,
      verdictAt: null
    };
  }

  function normalizeDay(day) {
    var d = emptyDay();
    if (!day || typeof day !== 'object') return d;
    d.cannabis = Boolean(day.cannabis);
    d.clopes = Boolean(day.clopes);
    d.feuilles = Boolean(day.feuilles);
    d.mood = Math.min(5, Math.max(1, Math.round(num(day.mood, 3))));
    d.trigger = TRIGGERS.some(function (t) { return t.id === day.trigger; }) ? day.trigger : null;
    d.jointMode = Boolean(day.jointMode);
    d.joints = Math.max(0, Math.round(num(day.joints, 0)));
    d.verdictAt = typeof day.verdictAt === 'string' && day.verdictAt ? day.verdictAt : null;
    return d;
  }

  function computeDay(settings, day) {
    var s = clampSettings(settings);
    var d = normalizeDay(day);
    var base = portionsCents(s);
    var cannabis = base.cannabis;
    var clopes = base.clopes;
    var feuilles = base.feuilles;
    var cannabisFromJoints = false;
    var feuillesFromJoints = false;

    if (d.jointMode && !d.cannabis && d.joints > 0) {
      cannabis = Math.round(d.joints * s.gramsPerJoint * s.eurPerGram * 100);
      cannabisFromJoints = true;
    }
    if (d.jointMode && !d.feuilles && d.joints > 0) {
      feuilles = Math.round((d.joints * s.bookletPrice * 100) / s.bookletSize);
      feuillesFromJoints = true;
    }

    var saved = (d.cannabis ? cannabis : 0) + (d.clopes ? clopes : 0) + (d.feuilles ? feuilles : 0);
    var lost = (d.cannabis ? 0 : cannabis) + (d.clopes ? 0 : clopes) + (d.feuilles ? 0 : feuilles);
    var clean = d.cannabis && d.clopes && d.feuilles;
    var status = 'open';
    if (d.verdictAt) status = clean ? 'clean' : 'failed';

    return {
      cannabis: cannabis,
      clopes: clopes,
      feuilles: feuilles,
      saved: saved,
      lost: lost,
      stake: cannabis + clopes + feuilles,
      clean: clean,
      status: status,
      cannabisFromJoints: cannabisFromJoints,
      feuillesFromJoints: feuillesFromJoints,
      joints: d.joints,
      mood: d.mood,
      trigger: d.trigger,
      verdictAt: d.verdictAt,
      on: { cannabis: d.cannabis, clopes: d.clopes, feuilles: d.feuilles }
    };
  }

  function dateKey(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function parseKey(key) {
    var parts = key.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDays(key, n) {
    var dt = parseKey(key);
    dt.setDate(dt.getDate() + n);
    return dateKey(dt);
  }

  function eachDate(start, end) {
    var out = [];
    var k = start;
    var guard = 0;
    while (k <= end && guard < 4000) {
      out.push(k);
      k = addDays(k, 1);
      guard += 1;
    }
    return out;
  }

  function isCleanRecord(rec) {
    return !!(rec && rec.verdictAt && rec.cannabis && rec.clopes && rec.feuilles);
  }

  function streakCount(state, today) {
    if (!state || !state.startedAt) return 0;
    var start = dateKey(new Date(state.startedAt));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > today) return 0;
    var epoch = typeof state.streakEpoch === 'string' ? state.streakEpoch : null;
    var todayRec = state.days && state.days[today];
    var cursor;
    if (todayRec && todayRec.verdictAt && !(todayRec.cannabis && todayRec.clopes && todayRec.feuilles)) {
      return 0;
    }
    if (isCleanRecord(todayRec)) cursor = today;
    else cursor = addDays(today, -1);

    var n = 0;
    while (cursor >= start) {
      if (epoch && cursor <= epoch) break;
      var rec = state.days && state.days[cursor];
      if (!isCleanRecord(rec)) break;
      n += 1;
      cursor = addDays(cursor, -1);
    }
    return n;
  }

  function commandFor(dayKey, mood, trigger) {
    var s = String(dayKey) + '|' + String(mood) + '|' + (trigger || '');
    var h = 0;
    for (var i = 0; i < s.length; i += 1) h = (Math.imul(h, 33) + s.charCodeAt(i)) >>> 0;
    return COMMANDS[h % COMMANDS.length];
  }

  function formatEuros(cents) {
    var rounded = Math.round(Number(cents) || 0);
    var neg = rounded < 0;
    var abs = Math.abs(rounded);
    var raw = (abs / 100).toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    var body = raw.replace(/[\u202F\u00A0\u2009]/g, ' ');
    return (neg ? '-' : '') + body + ' €';
  }

  function formatGap(cents) {
    var rounded = Math.round(Number(cents) || 0);
    if (rounded > 0) return '+' + formatEuros(rounded);
    return formatEuros(rounded);
  }

  function formatQty(n, maxDecimals) {
    if (!Number.isFinite(Number(n))) return '';
    var s = Number(n).toFixed(maxDecimals);
    if (s.indexOf('.') !== -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('.', ',');
  }

  function triggerLabel(id) {
    for (var i = 0; i < TRIGGERS.length; i += 1) {
      if (TRIGGERS[i].id === id) return TRIGGERS[i].label;
    }
    return '—';
  }

  function buildSeries(state, today) {
    var empty = { points: [], bars: [], saved: 0, lost: 0, gap: 0 };
    if (!state || !state.startedAt) return empty;
    var startDate = new Date(state.startedAt);
    if (Number.isNaN(startDate.getTime())) return empty;
    var start = dateKey(startDate);
    if (start > today) {
      return {
        points: [{ date: today, saved: 0, lost: 0, status: 'start' }],
        bars: [],
        saved: 0,
        lost: 0,
        gap: 0
      };
    }
    var dates = eachDate(start, today);
    var saved = 0;
    var lost = 0;
    var points = [{ date: start, saved: 0, lost: 0, status: 'start' }];
    var bars = [];
    for (var i = 0; i < dates.length; i += 1) {
      var date = dates[i];
      var isToday = date === today;
      var stored = state.days && state.days[date];
      var day = stored ? normalizeDay(stored) : (isToday ? emptyDay() : null);
      var status = 'none';
      var stake = 0;
      if (day && (day.verdictAt || isToday)) {
        var c = computeDay(state.settings, day);
        saved += c.saved;
        lost += c.lost;
        stake = c.stake;
        if (day.verdictAt) status = c.status;
        else status = c.clean ? 'preview-clean' : 'preview-open';
      }
      points.push({ date: date, saved: saved, lost: lost, status: status });
      bars.push({ date: date, stake: stake, status: status });
    }
    return { points: points, bars: bars, saved: saved, lost: lost, gap: saved - lost };
  }

  function loadState(raw) {
    var data = null;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (e) { data = null; }
    } else if (raw && typeof raw === 'object') data = raw;

    var state = {
      version: 1,
      startedAt: null,
      streakEpoch: null,
      settings: defaultSettings(),
      days: {}
    };
    if (!data || typeof data !== 'object') return state;
    if (typeof data.startedAt === 'string' && !Number.isNaN(new Date(data.startedAt).getTime())) {
      state.startedAt = data.startedAt;
    }
    if (typeof data.streakEpoch === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.streakEpoch)) {
      state.streakEpoch = data.streakEpoch;
    }
    state.settings = clampSettings(data.settings);
    if (data.days && typeof data.days === 'object') {
      Object.keys(data.days).forEach(function (key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        state.days[key] = normalizeDay(data.days[key]);
      });
    }
    return state;
  }

  function longDate(key) {
    var dt = parseKey(key);
    var wd = WEEKDAYS[(dt.getDay() + 6) % 7];
    return wd + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()];
  }

  function monthTitle(year, monthIndex) {
    var name = MONTHS[monthIndex];
    return name.charAt(0).toUpperCase() + name.slice(1) + ' ' + year;
  }

  function formatTime(iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
  }

  return {
    COMMANDS: COMMANDS,
    TRIGGERS: TRIGGERS,
    MONTHS: MONTHS,
    WEEKDAYS: WEEKDAYS,
    WEEK_LETTERS: WEEK_LETTERS,
    defaultSettings: defaultSettings,
    clampSettings: clampSettings,
    portionsCents: portionsCents,
    scaleSettingsToTotal: scaleSettingsToTotal,
    emptyDay: emptyDay,
    normalizeDay: normalizeDay,
    computeDay: computeDay,
    dateKey: dateKey,
    parseKey: parseKey,
    addDays: addDays,
    eachDate: eachDate,
    streakCount: streakCount,
    commandFor: commandFor,
    formatEuros: formatEuros,
    formatGap: formatGap,
    formatQty: formatQty,
    triggerLabel: triggerLabel,
    buildSeries: buildSeries,
    loadState: loadState,
    longDate: longDate,
    monthTitle: monthTitle,
    formatTime: formatTime
  };
});
