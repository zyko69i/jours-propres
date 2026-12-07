(function () {
  'use strict';

  var STORAGE_KEY = 'jours-propres';
  var SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  var STORIES = [
    { title: 'Par défaut.', defaults: true },
    {
      title: "T'as fumé.",
      body: "Vingt-deux euros trente chaque jour, six cent soixante-huit par mois. C'est pas une opinion, c'est ta facture."
    },
    {
      title: 'Trois cases.',
      body: 'Cannabis, clopes, feuilles. Tu coches ce que tu lâches, le chiffre monte. Pas de badge, pas de médaille.'
    },
    {
      title: 'Le soir.',
      body: "Le verdict verrouille la journée. C'est là que tu te mens le plus facilement, alors c'est là qu'on te demande la vérité."
    },
    {
      title: 'Trois sur cinq.',
      body: "Ton humeur tombe, une consigne s'affiche. Pas un psy, une phrase."
    },
    {
      title: 'Le chrono ne ment pas.',
      body: "Appuie sur Commencer et il démarre tout de suite, même si tu fumes encore. Chaque jour sans coche, c'est vingt-deux euros trente de plus qui s'en vont."
    },
    {
      title: 'Ton cœur.',
      body: "Dès que tu entres, il se met à battre. Pas pour te faire peur, pour te rappeler que c'est réel."
    }
  ];

  var GROUPS = [
    {
      title: 'Cannabis',
      hint: '',
      fields: [
        { key: 'gramsPerDay', label: 'Grammes par jour', decimals: 2 },
        { key: 'eurPerGram', label: 'Prix du gramme (€)', money: true },
        { key: 'gramsPerJoint', label: 'Grammes par joint', decimals: 3 }
      ]
    },
    {
      title: 'Clopes',
      hint: 'Paquet type Philip Morris.',
      fields: [
        { key: 'cigsPerDay', label: 'Cigarettes par jour', decimals: 2 },
        { key: 'packPrice', label: 'Prix du paquet (€)', money: true },
        { key: 'packSize', label: 'Cigarettes par paquet', integer: true }
      ]
    },
    {
      title: 'Feuilles',
      hint: 'Carnet type OCB Slim.',
      fields: [
        { key: 'feuillesDaily', label: 'Budget par jour (€)', money: true },
        { key: 'bookletPrice', label: 'Prix du carnet (€)', money: true },
        { key: 'bookletSize', label: 'Feuilles par carnet', integer: true }
      ]
    }
  ];

  var storageOk = true;
  var state = loadState();
  var ui = {
    view: state.startedAt ? 'main' : 'onboarding',
    story: 0,
    menu: false,
    confirm: false,
    detail: null,
    year: null,
    month: null,
    returnView: 'main',
    todaySeen: null
  };
  var lastView = null;
  var touch = null;
  var ignoreClick = false;
  var app = document.getElementById('app');

  function loadState() {
    try {
      return JP.loadState(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      storageOk = false;
      return JP.loadState(null);
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        startedAt: state.startedAt,
        streakEpoch: state.streakEpoch,
        settings: state.settings,
        days: state.days
      }));
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayKey() {
    return JP.dateKey(new Date());
  }

  function ensureToday() {
    var key = todayKey();
    if (!state.days[key]) state.days[key] = JP.emptyDay();
    return state.days[key];
  }

  function currentRecord() {
    return state.days[todayKey()] || JP.emptyDay();
  }

  function startKey() {
    if (!state.startedAt) return null;
    var date = new Date(state.startedAt);
    if (Number.isNaN(date.getTime())) return null;
    return JP.dateKey(date);
  }

  function heartSVG(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 52C18.5 40.5 8 31.5 8 22.2 8 15.2 13.4 10 20.2 10c4 0 7.2 1.9 9.3 4.8L32 18.2l2.5-3.4C36.6 11.9 39.8 10 43.8 10 50.6 10 56 15.2 56 22.2 56 31.5 45.5 40.5 32 52z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  }

  function arrowSVG(direction) {
    var d = direction === 'left' ? 'M14 6 L8 12 L14 18' : 'M10 6 L16 12 L10 18';
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function switchHTML(opts) {
    return '<button type="button" class="switch' + (opts.lock ? ' lock' : '') + '" role="switch" aria-checked="' +
      (opts.on ? 'true' : 'false') + '" aria-label="' + esc(opts.label) + '" data-action="' + opts.action + '"' +
      (opts.key ? ' data-key="' + opts.key + '"' : '') + (opts.disabled ? ' disabled' : '') +
      '><span class="knob"></span></button>';
  }

function moneyLine(calc) {
  var saved = '<span class="nowrap">' + esc(JP.formatEuros(calc.saved)) + '</span>';
  var lost = '<span class="nowrap">' + esc(JP.formatEuros(calc.lost)) + '</span>';
  if (!calc.verdictAt) return 'Pas verrouillé · ' + saved + ' retenus · ' + lost + ' en jeu';
  if (calc.status === 'clean') return 'Verrouillé · jour propre · ' + saved;
  return 'Verrouillé · jour raté · ' + lost + ' cramés · ' + saved + ' retenus';
}

  function jointHint() {
    var s = state.settings;
    var grams = JP.formatQty(s.gramsPerJoint, 3);
    var price = JP.formatEuros(Math.round(s.eurPerGram * 100));
    return grams + ' g × ' + price + ' × le nombre. Les feuilles suivent si la case est éteinte.';
  }

  function fieldValue(field) {
    var value = state.settings[field.key];
    if (field.integer) return String(Math.round(value));
    if (field.money) return Number(value).toFixed(2).replace('.', ',');
    return JP.formatQty(value, field.decimals || 2);
  }

  function parseNum(raw) {
    if (typeof raw !== 'string') return null;
    var text = raw.trim().replace(/\s/g, '').replace(',', '.');
    if (!text || text === '.' || text === '-') return null;
    var n = Number(text);
    return Number.isFinite(n) ? n : null;
  }

  function tabs(active) {
    return '<nav class="tabs">' +
      '<button type="button" data-action="calendar"' + (active === 'calendar' ? ' aria-current="page"' : '') + '>Calendrier</button>' +
      '<button type="button" data-action="curves"' + (active === 'curves' ? ' aria-current="page"' : '') + '>Courbes</button>' +
      '</nav>';
  }

  function brand() {
    return '<button type="button" class="brand" data-action="home">' + heartSVG('heart-sm') + '<span>Jours Propres</span></button>';
  }

  function renderOnboarding() {
    var story = STORIES[ui.story];
    var bars = STORIES.map(function (_, index) {
      return '<span class="' + (index <= ui.story ? 'on' : '') + '"></span>';
    }).join('');
    var body;
    if (story.defaults) {
      body = '<p>22,30 € par jour.<br>Cannabis, 8 € le gramme, 0,115 g par joint.<br>Philip Morris, 13 € le paquet de 20.<br>OCB Slim, 1,25 € le carnet de 32.</p>' +
        '<p class="story-note">Tu changes ça dans Réglages. Si tu n\'y touches pas, ce sont ces chiffres.</p>' +
        '<button type="button" class="text-btn" data-action="settings">Réglages</button>';
    } else {
      body = '<p>' + esc(story.body) + '</p>';
    }
    var foot = ui.story === STORIES.length - 1
      ? '<button type="button" class="commencer" data-action="commencer">Commencer</button>'
      : '<button type="button" class="arrow" data-action="story-next" aria-label="Suivant"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    return '<section class="onboard" data-story="' + ui.story + '">' +
      '<div class="progress" aria-hidden="true">' + bars + '</div>' +
      '<div class="story" data-action="story-tap"><div class="story-inner">' +
      '<h1 id="story-title">' + esc(story.title) + '</h1>' + body +
      '</div></div>' +
      '<div class="onboard-foot">' + foot + '</div>' +
      '</section>';
  }

  function renderMain() {
    var today = todayKey();
    var rec = currentRecord();
    var calc = JP.computeDay(state.settings, rec);
    var series = JP.buildSeries(state, today);
    var locked = !!rec.verdictAt;
    var lockClass = locked ? 'locked' : '';
    var menu = ui.menu
      ? '<div class="dropdown" role="menu">' +
        '<button type="button" data-action="settings">Réglages</button>' +
        '<button type="button" data-action="reset-ask">Réinitialiser la série</button>' +
        '<button type="button" data-action="export">Exporter les données</button>' +
        '</div>'
      : '';
    var command = rec.mood <= 3
      ? '<p class="command" id="command">' + esc(JP.commandFor(today, rec.mood, rec.trigger)) + '</p>'
      : '';
    var triggerOptions = '<option value="">—</option>' + JP.TRIGGERS.map(function (item) {
      return '<option value="' + item.id + '"' + (rec.trigger === item.id ? ' selected' : '') + '>' + esc(item.label) + '</option>';
    }).join('');
    var joints = rec.jointMode
      ? '<div class="joints"><span id="joints-label">Nombre de joints</span>' +
        '<input id="joints" inputmode="numeric" autocomplete="off" aria-labelledby="joints-label" value="' + rec.joints + '"' + (locked ? ' disabled' : '') + '>' +
        '<p class="hint">' + esc(jointHint()) + '</p></div>'
      : '';
    var warn = storageOk ? '' : '<p class="warn">Stockage bloqué. Rien ne reste au rechargement.</p>';

    function row(key, label) {
      var on = !!rec[key];
      var cents = calc[key];
      return '<div class="row"><span>' + label + '</span><span class="row-right">' +
        '<span class="amt' + (on ? ' on' : '') + '" id="amt-' + key + '">' + JP.formatEuros(cents) + '</span>' +
        switchHTML({ on: on, label: label, action: 'toggle', key: key, disabled: locked }) +
        '</span></div>';
    }

    return '<section class="view main">' +
      '<div class="menu-wrap"><button type="button" class="icon-btn" data-action="menu" aria-label="Actions" aria-expanded="' + (ui.menu ? 'true' : 'false') + '">' +
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="6" cy="12" r="1.15" fill="currentColor"/><circle cx="12" cy="12" r="1.15" fill="currentColor"/><circle cx="18" cy="12" r="1.15" fill="currentColor"/></svg>' +
      '</button>' + menu + '</div>' +
      '<div class="hero"><div class="heart-slot">' + heartSVG('heart') + '</div>' +
      '<p class="savings" id="savings">' + JP.formatEuros(series.saved) + '</p>' +
      '<p class="savings-k">épargnés</p>' +
      '<p class="subline" id="subline">' + moneyLine(calc) + '</p></div>' +
      '<div class="' + lockClass + '"><div class="rows">' +
      row('cannabis', 'Cannabis') + row('clopes', 'Clopes') + row('feuilles', 'Feuilles') +
      '</div></div>' +
      '<div class="verdict' + (locked ? ' on' : '') + '"><div><div class="verdict-title">Verdict du soir</div>' +
      '<div class="verdict-time">' + (locked ? 'Verrouillé · ' + esc(JP.formatTime(rec.verdictAt)) : 'Pas encore') + '</div></div>' +
      switchHTML({ on: locked, label: 'Verdict du soir', action: 'verdict', lock: true }) +
      '</div>' +
      '<div class="' + lockClass + '">' +
      '<div class="mood-head"><span>Humeur</span><span id="mood-value">' + rec.mood + '</span></div>' +
      '<input id="mood" type="range" min="1" max="5" step="1" value="' + rec.mood + '" aria-label="Humeur"' + (locked ? ' disabled' : '') + '>' +
      '<div class="ticks" aria-hidden="true"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div>' +
      '<label class="field"><span>Déclencheur</span><select id="trigger"' + (locked ? ' disabled' : '') + '>' + triggerOptions + '</select></label>' +
      command +
      '<div class="row"><span>Mode par joints</span>' +
      switchHTML({ on: rec.jointMode, label: 'Mode par joints', action: 'joint', disabled: locked }) +
      '</div>' + joints + warn +
      '</div></section>' + tabs('main');
  }

  function dayVisual(key, today, start) {
    if (start && key < start) return 'before';
    if (key > today) return 'future';
    var rec = state.days[key];
    if (!rec || !rec.verdictAt) return 'none';
    if (rec.cannabis && rec.clopes && rec.feuilles) return 'clean';
    return 'failed';
  }

  function statusWord(status) {
    if (status === 'clean') return 'propre';
    if (status === 'failed') return 'raté';
    if (status === 'before') return 'avant le départ';
    if (status === 'future') return 'pas encore';
    return 'sans verdict';
  }

  function renderCalendar() {
    var today = todayKey();
    var start = startKey();
    var now = new Date();
    if (ui.year == null) {
      ui.year = now.getFullYear();
      ui.month = now.getMonth();
    }
    var min = start ? (new Date(state.startedAt).getFullYear() * 12 + new Date(state.startedAt).getMonth()) : (now.getFullYear() * 12 + now.getMonth());
    var max = now.getFullYear() * 12 + now.getMonth();
    var current = ui.year * 12 + ui.month;
    var first = new Date(ui.year, ui.month, 1);
    var pad = (first.getDay() + 6) % 7;
    var count = new Date(ui.year, ui.month + 1, 0).getDate();
    var cells = '';
    for (var i = 0; i < pad; i += 1) cells += '<span class="cell pad"></span>';
    for (var day = 1; day <= count; day += 1) {
      var key = JP.dateKey(new Date(ui.year, ui.month, day));
      var status = dayVisual(key, today, start);
      var cls = 'cell ' + status + (key === today ? ' today' : '');
      cells += '<button type="button" class="' + cls + '" data-action="day" data-date="' + key + '" aria-label="' +
        esc(JP.longDate(key) + ', ' + statusWord(status)) + '">' + day + '</button>';
    }
    var head = JP.WEEK_LETTERS.map(function (letter) { return '<span>' + letter + '</span>'; }).join('');
    var streak = JP.streakCount(state, today);
    return '<section class="view calendar">' + brand() +
      '<div class="month-nav">' +
      '<button type="button" data-action="month" data-delta="-1" aria-label="Mois précédent"' + (current <= min ? ' aria-disabled="true"' : '') + '>' + arrowSVG('left') + '</button>' +
      '<h1>' + esc(JP.monthTitle(ui.year, ui.month)) + '</h1>' +
      '<button type="button" data-action="month" data-delta="1" aria-label="Mois suivant"' + (current >= max ? ' aria-disabled="true"' : '') + '>' + arrowSVG('right') + '</button>' +
      '</div>' +
      '<div class="cal-head">' + head + '</div>' +
      '<div class="cal-grid">' + cells + '</div>' +
      '<div class="legend"><span><i class="swatch green"></i>Propre</span><span><i class="swatch red"></i>Raté</span><span><i class="swatch grey"></i>Sans verdict</span></div>' +
      '<div class="streak-bar" id="streak">Série : ' + streak + ' ' + (streak === 1 ? 'jour' : 'jours') + '</div>' +
      '</section>' + tabs('calendar');
  }

  function sheetRow(label, value) {
    return '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>';
  }

  function partText(cents, on, extra) {
    return JP.formatEuros(cents) + ' ' + (on ? 'épargnés' : 'cramés') + (extra || '');
  }

  function renderDetail(key) {
    var today = todayKey();
    var start = startKey();
    var status = dayVisual(key, today, start);
    var rec = state.days[key];
    var inner = '<h2>' + esc(JP.longDate(key)) + '</h2>';
    if (status === 'before') {
      inner += '<p class="sheet-empty">Avant le départ.</p>';
    } else if (status === 'future') {
      inner += '<p class="sheet-empty">Pas encore.</p>';
    } else if (!rec || !rec.verdictAt) {
      inner += '<p class="status none">Sans verdict</p>';
      if (key === today) {
        var live = JP.computeDay(state.settings, rec || JP.emptyDay());
        inner += '<dl>' +
          sheetRow('Montant', JP.formatEuros(live.stake)) +
          sheetRow('Cannabis', partText(live.cannabis, live.on.cannabis, live.cannabisFromJoints ? ' · ' + live.joints + ' joints' : '')) +
          sheetRow('Clopes', partText(live.clopes, live.on.clopes, '')) +
          sheetRow('Feuilles', partText(live.feuilles, live.on.feuilles, live.feuillesFromJoints ? ' · ' + live.joints + ' feuilles' : '')) +
          '</dl><p class="sheet-empty">Rien n\'est figé.</p>';
      } else {
        inner += '<p class="sheet-empty">Rien n\'est compté.</p>';
      }
    } else {
      var calc = JP.computeDay(state.settings, rec);
      inner += '<p class="status ' + calc.status + '">' + (calc.status === 'clean' ? 'Propre' : 'Raté') + '</p><dl>' +
        sheetRow('Verdict', JP.formatTime(rec.verdictAt)) +
        sheetRow('Humeur', String(calc.mood)) +
        sheetRow('Déclencheur', JP.triggerLabel(calc.trigger)) +
        sheetRow('Montant', JP.formatEuros(calc.stake)) +
        sheetRow('Cannabis', partText(calc.cannabis, calc.on.cannabis, calc.cannabisFromJoints ? ' · ' + calc.joints + ' joints' : '')) +
        sheetRow('Clopes', partText(calc.clopes, calc.on.clopes, '')) +
        sheetRow('Feuilles', partText(calc.feuilles, calc.on.feuilles, calc.feuillesFromJoints ? ' · ' + calc.joints + ' feuilles' : '')) +
        '</dl>';
    }
    return '<div class="backdrop" data-action="close-detail"><div class="sheet">' + inner +
      '<button type="button" class="ghost-btn" data-action="close-detail">Fermer</button></div></div>';
  }

  function r1(n) { return Math.round(n * 10) / 10; }

  function shortDate(key) {
    var date = JP.parseKey(key);
    return date.getDate() + ' ' + SHORT_MONTHS[date.getMonth()];
  }

  function polyPoints(indices, pts, xOf, yOf, pick) {
    return indices.map(function (index) {
      return r1(xOf(index)) + ',' + r1(yOf(pick(pts[index])));
    }).join(' ');
  }

  function lineChart(series, today) {
    var pts = series.points;
    if (!pts || pts.length < 2) return '<p class="sheet-empty">Pas encore de courbe.</p>';
    var w = 350;
    var h = 250;
    var padX = 6;
    var padY = 16;
    var maxAbs = 100;
    pts.forEach(function (point) { maxAbs = Math.max(maxAbs, point.saved, point.lost); });
    var innerW = w - padX * 2;
    var innerH = h - padY * 2;
    function xOf(index) {
      return padX + (index / (pts.length - 1)) * innerW;
    }
    function yOf(value) {
      return padY + innerH / 2 - (value / maxAbs) * (innerH / 2);
    }
    var last = pts.length - 1;
    var preview = String(pts[last].status || '').indexOf('preview') === 0;
    var all = pts.map(function (_, index) { return index; });
    var solid = preview ? all.slice(0, -1) : all;
    var dash = preview ? all.slice(Math.max(0, all.length - 2)) : [];
    function stroke(indices, pick, cls) {
      if (indices.length < 2) return '';
      return '<polyline class="' + cls + '" points="' + polyPoints(indices, pts, xOf, yOf, pick) + '"/>';
    }
    var endLabel = pts[last].date === today ? "aujourd'hui" : shortDate(pts[last].date);
    var y0 = r1(yOf(0));
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<line class="axis" x1="' + padX + '" y1="' + y0 + '" x2="' + (w - padX) + '" y2="' + y0 + '"/>' +
      stroke(solid, function (p) { return p.saved; }, 'line-green') +
      stroke(dash, function (p) { return p.saved; }, 'line-green dashed') +
      stroke(solid, function (p) { return -p.lost; }, 'line-red') +
      stroke(dash, function (p) { return -p.lost; }, 'line-red dashed') +
      '<circle class="dot-start" cx="' + r1(xOf(0)) + '" cy="' + y0 + '" r="2.4"/>' +
      '<circle class="dot-green" cx="' + r1(xOf(last)) + '" cy="' + r1(yOf(pts[last].saved)) + '" r="2.6"/>' +
      '<circle class="dot-red" cx="' + r1(xOf(last)) + '" cy="' + r1(yOf(-pts[last].lost)) + '" r="2.6"/>' +
      '<text class="chart-label" x="' + padX + '" y="' + (h - 2) + '">départ</text>' +
      '<text class="chart-label" x="' + (w - padX) + '" y="' + (h - 2) + '" text-anchor="end">' + esc(endLabel) + '</text>' +
      '</svg>';
  }

  function barChart(series) {
    var bars = series.bars || [];
    if (!bars.length) return '';
    var n = bars.length;
    var slot = n > 12 ? 16 : Math.max(18, Math.min(32, Math.floor(340 / n)));
    var vbW = Math.max(350, n * slot + 10);
    var vbH = 168;
    var padT = 8;
    var padB = 22;
    var innerH = vbH - padT - padB;
    var max = 1;
    bars.forEach(function (bar) { max = Math.max(max, bar.stake); });
    var html = '<svg class="bars" viewBox="0 0 ' + vbW + ' ' + vbH + '" style="width:' + (vbW > 350 ? vbW + 'px' : '100%') + ';height:168px">';
    for (var i = 0; i < n; i += 1) {
      var bar = bars[i];
      var bw = Math.min(slot - 4, n > 18 ? 8 : 14);
      var x = 6 + i * slot + (slot - bw) / 2;
      var bh = bar.stake > 0 ? Math.max(3, (bar.stake / max) * innerH) : 2;
      var y = padT + innerH - bh;
      var color = '#2c2c2c';
      var opacity = 1;
      if (bar.status === 'clean') color = '#3faf6a';
      else if (bar.status === 'failed') color = '#d45454';
      else if (bar.status === 'preview-clean') { color = '#3faf6a'; opacity = 0.45; }
      else if (bar.status === 'preview-open') { color = '#d45454'; opacity = 0.45; }
      html += '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + bw + '" height="' + r1(bh) + '" rx="2" fill="' + color + '" fill-opacity="' + opacity + '"/>';
      if (n <= 12 || i === 0 || i === n - 1 || (i + 1) % 5 === 0) {
        html += '<text class="chart-label" x="' + r1(x + bw / 2) + '" y="' + (vbH - 6) + '" text-anchor="middle">' + JP.parseKey(bar.date).getDate() + '</text>';
      }
    }
    html += '</svg>';
    return html;
  }

  function renderCurves() {
    var today = todayKey();
    var series = JP.buildSeries(state, today);
    var gapClass = series.gap > 0 ? ' pos' : series.gap < 0 ? ' neg' : '';
    var aria = 'Écart ' + JP.formatGap(series.gap) + '. Épargné ' + JP.formatEuros(series.saved) + '. Cramé ' + JP.formatEuros(series.lost) + '.';
    return '<section class="view curves">' + brand() +
      '<h1 class="screen-title">Courbes</h1>' +
      '<div class="chart-wrap" role="img" aria-label="' + esc(aria) + '">' +
      lineChart(series, today) +
      '<div class="gap' + gapClass + '"><div class="gap-k">Écart</div><div class="gap-n" id="gap">' + esc(JP.formatGap(series.gap)) + '</div></div>' +
      '</div>' +
      '<div class="legend"><span><i class="swatch green"></i>Épargné</span><span><i class="swatch red"></i>Cramé</span></div>' +
      '<h2 class="section">Par jour</h2>' +
      '<div class="bars-scroll">' + barChart(series) + '</div>' +
      '</section>' + tabs('curves');
  }

function euroField(cents) {
  return (Math.round(cents) / 100).toFixed(2).replace('.', ',');
}

function renderSettings() {
  var portions = JP.portionsCents(state.settings);
    var fields = GROUPS.map(function (group) {
      var inputs = group.fields.map(function (field) {
        return '<label class="field"><span>' + esc(field.label) + '</span>' +
          '<input data-setting="' + field.key + '" inputmode="' + (field.integer ? 'numeric' : 'decimal') + '" autocomplete="off" value="' + esc(fieldValue(field)) + '"></label>';
      }).join('');
      return '<h2>' + esc(group.title) + '</h2>' +
        (group.hint ? '<p class="group-hint">' + esc(group.hint) + '</p>' : '') + inputs;
    }).join('');
    return '<section class="view settings">' +
      '<button type="button" class="text-btn back" data-action="back">Fermer</button>' +
      '<h1>Réglages</h1>' +
      '<p class="lead">Le total est la somme des trois parts. Un jour propre l\'ajoute en entier.</p>' +
      '<label class="field"><span>Total du jour (€)</span>' +
      '<input id="set-total" data-setting="total" inputmode="decimal" autocomplete="off" value="' + esc(euroField(portions.total)) + '"></label>' +
      '<p class="split">Cannabis ' + JP.formatEuros(portions.cannabis) + ' · Clopes ' + JP.formatEuros(portions.clopes) + ' · Feuilles ' + JP.formatEuros(portions.feuilles) + '</p>' +
      fields + '</section>';
  }

  function renderConfirm() {
    var n = JP.streakCount(state, todayKey());
    return '<div class="backdrop center" data-action="reset-cancel"><div class="dialog" role="alertdialog" aria-labelledby="reset-title">' +
      '<h2 id="reset-title">Remettre la série à zéro</h2>' +
      '<p>La série est à ' + n + ' ' + (n === 1 ? 'jour' : 'jours') + '. Elle repart de zéro. Les jours déjà enregistrés restent.</p>' +
      '<div class="dialog-actions">' +
      '<button type="button" class="ghost-btn" data-action="reset-cancel">Annuler</button>' +
      '<button type="button" class="solid-btn" data-action="reset-do">Remettre à zéro</button>' +
      '</div></div></div>';
  }

  function render() {
    if (!state.startedAt && ui.view !== 'settings') ui.view = 'onboarding';
    ui.todaySeen = todayKey();
    var viewChanged = lastView !== ui.view;
    lastView = ui.view;
    var html = '';
    if (ui.view === 'onboarding') html = renderOnboarding();
    else if (ui.view === 'settings') html = renderSettings();
    else if (ui.view === 'calendar') html = renderCalendar();
    else if (ui.view === 'curves') html = renderCurves();
    else html = renderMain();
    if (ui.detail && ui.view === 'calendar') html += renderDetail(ui.detail);
    if (ui.confirm) html += renderConfirm();
    app.dataset.view = ui.view;
    app.innerHTML = html;
    if (viewChanged) window.scrollTo(0, 0);
  }

  function refreshMoney() {
    var today = todayKey();
    var rec = state.days[today] || JP.emptyDay();
    var calc = JP.computeDay(state.settings, rec);
    var series = JP.buildSeries(state, today);
    var savings = document.getElementById('savings');
    if (savings) savings.textContent = JP.formatEuros(series.saved);
    var sub = document.getElementById('subline');
    if (sub) sub.innerHTML = moneyLine(calc);
    var mood = document.getElementById('mood-value');
    if (mood) mood.textContent = String(rec.mood);
    var command = document.getElementById('command');
    if (command) command.textContent = JP.commandFor(today, rec.mood, rec.trigger);
    ['cannabis', 'clopes', 'feuilles'].forEach(function (key) {
      var el = document.getElementById('amt-' + key);
      if (!el) return;
      el.textContent = JP.formatEuros(calc[key]);
      el.classList.toggle('on', !!calc.on[key]);
    });
  }

  function storyNext() {
    if (ui.story >= STORIES.length - 1) return;
    ui.story += 1;
    render();
  }

  function storyPrev() {
    if (ui.story <= 0) return;
    ui.story -= 1;
    render();
  }

  function openSettings() {
    if (ui.view !== 'settings') ui.returnView = ui.view;
    ui.menu = false;
    ui.view = 'settings';
    render();
  }

  function closeSettings() {
    ui.view = !state.startedAt ? 'onboarding' : (ui.returnView || 'main');
    if (!state.startedAt) ui.view = 'onboarding';
    render();
  }

  function commencer() {
    if (state.startedAt) {
      ui.view = 'main';
      render();
      return;
    }
    state.startedAt = new Date().toISOString();
    save();
    ui.view = 'main';
    render();
  }

  function toggleKey(key) {
    var rec = ensureToday();
    if (rec.verdictAt) return;
    rec[key] = !rec[key];
    save();
    render();
  }

  function toggleVerdict() {
    var rec = ensureToday();
    rec.verdictAt = rec.verdictAt ? null : new Date().toISOString();
    save();
    render();
  }

  function toggleJoint() {
    var rec = ensureToday();
    if (rec.verdictAt) return;
    rec.jointMode = !rec.jointMode;
    save();
    render();
  }

  function exportData() {
    var payload = {
      app: 'Jours Propres',
      exportedAt: new Date().toISOString(),
      version: 1,
      startedAt: state.startedAt,
      streakEpoch: state.streakEpoch,
      settings: state.settings,
      days: state.days
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'jours-propres-' + todayKey() + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    ui.menu = false;
    render();
  }

  function commitSetting(key, raw) {
    var value = parseNum(raw);
    if (value == null || value < 0) {
      render();
      return;
    }
    if (key === 'total') {
      state.settings = JP.scaleSettingsToTotal(state.settings, value);
    } else {
      var next = Object.assign({}, state.settings);
      if (key === 'packSize' || key === 'bookletSize') next[key] = Math.max(1, Math.round(value));
      else next[key] = value;
      state.settings = JP.clampSettings(next);
    }
    save();
    render();
  }

  function monthShift(delta, disabled) {
    if (disabled) return;
    var now = new Date();
    var start = state.startedAt ? new Date(state.startedAt) : now;
    var min = start.getFullYear() * 12 + start.getMonth();
    var max = now.getFullYear() * 12 + now.getMonth();
    var next = new Date(ui.year, ui.month + delta, 1);
    var index = next.getFullYear() * 12 + next.getMonth();
    if (index < min || index > max) return;
    ui.year = next.getFullYear();
    ui.month = next.getMonth();
    render();
  }

  function onClick(event) {
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    var closedMenu = false;
    if (ui.menu && !event.target.closest('.menu-wrap')) {
      ui.menu = false;
      closedMenu = true;
    }
    var button = event.target.closest('[data-action]');
    if (!button || !app.contains(button)) {
      if (closedMenu) render();
      return;
    }
    var action = button.dataset.action;
    if ((action === 'close-detail' || action === 'reset-cancel') && button.classList.contains('backdrop') && event.target !== button) {
      if (closedMenu) render();
      return;
    }
    if (action === 'menu') {
      ui.menu = !ui.menu;
      render();
      return;
    }
    if (action === 'story-next') storyNext();
    else if (action === 'story-tap') {
      var rect = button.getBoundingClientRect();
      if (event.clientX - rect.left < rect.width * 0.32) storyPrev();
      else storyNext();
    } else if (action === 'commencer') commencer();
    else if (action === 'settings') openSettings();
    else if (action === 'back' || action === 'home') {
      if (action === 'back') closeSettings();
      else { ui.view = 'main'; ui.menu = false; ui.detail = null; render(); }
    } else if (action === 'calendar') {
      ui.view = 'calendar';
      ui.menu = false;
      ui.detail = null;
      render();
    } else if (action === 'curves') {
      ui.view = 'curves';
      ui.menu = false;
      render();
    } else if (action === 'toggle') {
      if (['cannabis', 'clopes', 'feuilles'].indexOf(button.dataset.key) !== -1) toggleKey(button.dataset.key);
    } else if (action === 'verdict') toggleVerdict();
    else if (action === 'joint') toggleJoint();
    else if (action === 'month') monthShift(Number(button.dataset.delta), button.getAttribute('aria-disabled') === 'true');
    else if (action === 'day') { ui.detail = button.dataset.date; render(); }
    else if (action === 'close-detail') { ui.detail = null; render(); }
    else if (action === 'reset-ask') { ui.menu = false; ui.confirm = true; render(); }
    else if (action === 'reset-cancel') { ui.confirm = false; render(); }
    else if (action === 'reset-do') {
      state.streakEpoch = todayKey();
      save();
      ui.confirm = false;
      render();
    } else if (action === 'export') exportData();
  }

  app.addEventListener('click', onClick);

  app.addEventListener('input', function (event) {
    var target = event.target;
    if (target.id === 'mood') {
      var rec = ensureToday();
      if (rec.verdictAt) return;
      var previous = rec.mood;
      rec.mood = Number(target.value);
      save();
      if ((previous <= 3) !== (rec.mood <= 3)) render();
      else refreshMoney();
      return;
    }
    if (target.id === 'joints') {
      var day = ensureToday();
      if (day.verdictAt) return;
      var raw = target.value.trim();
      if (raw === '') day.joints = 0;
      else if (/^\d{1,3}$/.test(raw)) day.joints = Number(raw);
      else return;
      save();
      refreshMoney();
    }
  });

  app.addEventListener('change', function (event) {
    var target = event.target;
    if (target.id === 'trigger') {
      var rec = ensureToday();
      if (rec.verdictAt) return;
      rec.trigger = target.value || null;
      save();
      render();
      return;
    }
    if (target.id === 'joints') {
      var day = state.days[todayKey()];
      target.value = String(day ? day.joints : 0);
      return;
    }
    if (target.dataset.setting) commitSetting(target.dataset.setting, target.value);
  });

  app.addEventListener('touchstart', function (event) {
    if (ui.view !== 'onboarding') return;
    if (event.target.closest('button, a, input, select, label')) return;
    var point = event.changedTouches[0];
    touch = { x: point.clientX, y: point.clientY };
  }, { passive: true });

  app.addEventListener('touchend', function (event) {
    if (!touch || ui.view !== 'onboarding') return;
    var point = event.changedTouches[0];
    var dx = point.clientX - touch.x;
    var dy = point.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    ignoreClick = true;
    setTimeout(function () { ignoreClick = false; }, 500);
    if (dx < 0) storyNext();
    else storyPrev();
  }, { passive: true });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (ui.menu) { ui.menu = false; render(); }
      else if (ui.confirm) { ui.confirm = false; render(); }
      else if (ui.detail) { ui.detail = null; render(); }
      return;
    }
    if (ui.view !== 'onboarding') return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (event.key === 'ArrowRight') storyNext();
    if (event.key === 'ArrowLeft') storyPrev();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (todayKey() !== ui.todaySeen) render();
  });

  render();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }
})();
