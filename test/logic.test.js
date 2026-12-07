const test = require('node:test');
const assert = require('node:assert/strict');
const JP = require('../logic.js');

function day(partial) {
  return Object.assign(JP.emptyDay(), partial);
}

test('default portions sum to 22,30 €', () => {
  const p = JP.portionsCents(JP.defaultSettings());
  assert.equal(p.cannabis, 800);
  assert.equal(p.clopes, 1300);
  assert.equal(p.feuilles, 130);
  assert.equal(p.total, 2230);
  assert.equal(JP.formatEuros(p.total), '22,30 €');
});

test('clean day banks the full total, joints ignored when nothing was smoked', () => {
  const d = day({
    cannabis: true,
    clopes: true,
    feuilles: true,
    jointMode: true,
    joints: 6,
    verdictAt: '2026-12-07T21:00:00'
  });
  const c = JP.computeDay(JP.defaultSettings(), d);
  assert.equal(c.status, 'clean');
  assert.equal(c.saved, 2230);
  assert.equal(c.lost, 0);
  assert.equal(c.stake, 2230);
  assert.equal(c.cannabisFromJoints, false);
});

test('all boxes off and locked burns the full day', () => {
  const c = JP.computeDay(JP.defaultSettings(), day({ verdictAt: '2026-12-07T21:00:00' }));
  assert.equal(c.status, 'failed');
  assert.equal(c.saved, 0);
  assert.equal(c.lost, 2230);
  assert.equal(c.clean, false);
});

test('partial day splits saved and lost', () => {
  const c = JP.computeDay(JP.defaultSettings(), day({
    cannabis: true,
    verdictAt: '2026-12-07T21:00:00'
  }));
  assert.equal(c.status, 'failed');
  assert.equal(c.saved, 800);
  assert.equal(c.lost, 1430);
  assert.equal(c.stake, 2230);
});

test('joint mode replaces cannabis and papers only for boxes that are off', () => {
  const c = JP.computeDay(JP.defaultSettings(), day({
    cannabis: false,
    clopes: true,
    feuilles: false,
    jointMode: true,
    joints: 4,
    verdictAt: '2026-12-07T22:00:00'
  }));
  assert.equal(c.cannabis, 368);
  assert.equal(c.feuilles, 16);
  assert.equal(c.clopes, 1300);
  assert.equal(c.saved, 1300);
  assert.equal(c.lost, 384);
  assert.equal(c.stake, 1684);
  assert.equal(c.cannabisFromJoints, true);
  assert.equal(c.feuillesFromJoints, true);
});

test('joint mode with zero joints keeps the daily cannabis budget', () => {
  const c = JP.computeDay(JP.defaultSettings(), day({
    jointMode: true,
    joints: 0,
    verdictAt: '2026-12-07T22:00:00'
  }));
  assert.equal(c.cannabis, 800);
  assert.equal(c.cannabisFromJoints, false);
  assert.equal(c.lost, 2230);
});

test('open day has no verdict status', () => {
  const c = JP.computeDay(JP.defaultSettings(), day({ cannabis: true }));
  assert.equal(c.status, 'open');
  assert.equal(c.verdictAt, null);
  assert.equal(c.saved, 800);
});

test('scaling the daily total keeps the sum exact', () => {
  const scaled = JP.scaleSettingsToTotal(JP.defaultSettings(), 30);
  assert.equal(JP.portionsCents(scaled).total, 3000);
  const identity = JP.scaleSettingsToTotal(JP.defaultSettings(), 22.3);
  assert.equal(JP.portionsCents(identity).total, 2230);
  const zero = JP.scaleSettingsToTotal(JP.defaultSettings(), 0);
  assert.equal(JP.portionsCents(zero).total, 0);
});

test('clamp rejects negatives and bad pack sizes', () => {
  const s = JP.clampSettings({ eurPerGram: -4, packSize: 0, gramsPerJoint: '0,2', feuillesDaily: '2,5' });
  assert.equal(s.eurPerGram, 0);
  assert.equal(s.packSize, 1);
  assert.equal(s.gramsPerJoint, 0.2);
  assert.equal(s.feuillesDaily, 2.5);
});

test('streak counts clean days and stops on a miss, a fail, or a reset', () => {
  const today = '2026-12-07';
  const state = JP.loadState({
    startedAt: '2026-11-01T08:00:00',
    days: {}
  });
  function put(offset, rec) {
    state.days[JP.addDays(today, offset)] = day(rec);
  }
  put(0, { cannabis: true, clopes: true, feuilles: true, verdictAt: '2026-12-07T21:00:00' });
  put(-1, { cannabis: true, clopes: true, feuilles: true, verdictAt: '2026-12-06T21:00:00' });
  put(-2, { cannabis: true, clopes: true, feuilles: true, verdictAt: '2026-12-05T21:00:00' });
  assert.equal(JP.streakCount(state, today), 3);

  state.days[today].verdictAt = null;
  assert.equal(JP.streakCount(state, today), 2);

  delete state.days[JP.addDays(today, -1)];
  assert.equal(JP.streakCount(state, today), 0);

  state.days[JP.addDays(today, -1)] = day({
    cannabis: true, clopes: true, feuilles: true, verdictAt: '2026-12-06T21:00:00'
  });
  state.days[today] = day({ verdictAt: '2026-12-07T21:00:00' });
  assert.equal(JP.streakCount(state, today), 0);

  state.days[today] = day({
    cannabis: true, clopes: true, feuilles: true, verdictAt: '2026-12-07T21:00:00'
  });
  state.streakEpoch = today;
  assert.equal(JP.streakCount(state, today), 0);
  state.streakEpoch = JP.addDays(today, -1);
  assert.equal(JP.streakCount(state, today), 1);
});

test('series starts at zero and misses do not move the money', () => {
  const today = '2026-12-07';
  const start = '2026-12-05';
  const state = JP.loadState({
    startedAt: start + 'T09:15:00',
    settings: JP.defaultSettings(),
    days: {}
  });
  state.days['2026-12-05'] = day({
    cannabis: true, clopes: true, feuilles: true, verdictAt: start + 'T21:00:00'
  });
  state.days[today] = day({ cannabis: true, clopes: true });
  const series = JP.buildSeries(state, today);
  assert.equal(series.points[0].saved, 0);
  assert.equal(series.points[0].lost, 0);
  assert.equal(series.points[1].saved, 2230);
  assert.equal(series.points[1].lost, 0);
  assert.equal(series.bars[1].status, 'none');
  assert.equal(series.bars[1].stake, 0);
  assert.equal(series.saved, 2230 + 800 + 1300);
  assert.equal(series.lost, 130);
  assert.equal(series.gap, series.saved - series.lost);
  assert.equal(series.bars[2].status, 'preview-open');
});

test('command is stable, in the list, and can change with the trigger', () => {
  const a = JP.commandFor('2026-12-07', 2, 'ennui');
  assert.equal(JP.commandFor('2026-12-07', 2, 'ennui'), a);
  assert.ok(JP.COMMANDS.includes(a));
  const seen = new Set(JP.TRIGGERS.map((t) => JP.commandFor('2026-12-07', 2, t.id)));
  assert.ok(seen.size > 1);
});

test('loadState drops corrupt days and keeps startedAt', () => {
  const state = JP.loadState(JSON.stringify({
    startedAt: '2026-12-01T10:00:00.000Z',
    streakEpoch: 'nope',
    settings: { gramsPerDay: 2 },
    days: {
      '2026-12-01': { cannabis: true, mood: 9, trigger: 'nope', joints: 2.4 },
      'bad': { cannabis: true }
    }
  }));
  assert.equal(state.startedAt, '2026-12-01T10:00:00.000Z');
  assert.equal(state.streakEpoch, null);
  assert.equal(state.settings.gramsPerDay, 2);
  assert.equal(state.settings.eurPerGram, 8);
  assert.equal(state.days['2026-12-01'].mood, 5);
  assert.equal(state.days['2026-12-01'].trigger, null);
  assert.equal(state.days['2026-12-01'].joints, 2);
  assert.equal(state.days.bad, undefined);
  assert.equal(JP.loadState('{').startedAt, null);
});
