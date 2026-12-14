// Run after release.py: node test_entry.cjs [path to Polestar checkout]
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { version } = require('./pack.json');
const polestar = path.resolve(process.argv[2] || path.join(__dirname, '../../polestar'));
const { runAddon } = require(path.join(polestar, 'tests/helpers/lua'));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'express-entry-'));
const name = 'PolestarPack_SideQuestExpress';

function start(level, setup = '', after = '', saved = '') {
  const result = runAddon({
    stubs: ['stub_world.lua'],
    before: `local w = stub.world; w.level = ${level}; ${setup}`,
    addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }, { name, dir: path.join(temp, name) }],
    saved: { Polestar: `PolestarDB = { schema = 1, settings = { behavior = { autoSelectGuide = false } } }
      ${saved}` },
    script: `stub.login(); stub.fire('QUEST_LOG_UPDATE'); stub.advance(0.5)
      local E = Polestar.Engine
      assert(E.SetGuide('sidequest-express/alliance'))
      stub.advance(0.5)
      local function live()
        local s = E.GetGuide().steps[E.GetLiveStep()]
        return s and s.title or 'finished'
      end
      local w = stub.world
      emit(live())
      ${after}`,
  });
  return result.emitted;
}

try {
  execFileSync('unzip', ['-q', path.join(__dirname, 'dist', `SideQuest-Express-${version}.zip`), '-d', temp]);
  const results = [];
  for (const [level, title] of [[1, 'Before the first pull'], [37, 'Road to Southern Watch'],
      [44, 'Steamwheedle pier'], [48, 'Last Gadgetzan stop'], [49, "Travel: Un'Goro Crater"],
      [53, 'Reach 55'], [60, 'finished']]) {
    results.push([`Level ${level}`, start(level), [title]]);
  }
  for (const race of ['Human', 'Dwarf', 'Gnome', 'NightElf', 'Skyborne']) {
    results.push([race, start(47, `w.race, w.raceName = '${race}', '${race}'; w.items[2592] = 120`,
        'w.setLevel(48); stub.advance(0.5); emit(live())'), ['Reach 48', 'Last Gadgetzan stop']]);
  }
  // v1.1.1 saved the two wool visits at absolute indices 162 and 173.
  for (const stop of [162, 173]) {
    const saved = `local skipped = {}
      for i = 1, ${stop - 1} do skipped[i] = true end
      PolestarCharDB = { schema = 1, skipped = { ['sidequest-express/alliance'] = skipped } }`;
    results.push([`Resume at ${stop}`, start(47, '', '', saved), ['Reach 48']]);
  }
  for (const wool of [0, 59, 60, 120]) {
    // Approach the Ironforge visit on an existing run, not via the fresh-start jump.
    const [, next] = start(14, `w.items[2592] = ${wool}`, `
      w.setLevel(15); stub.advance(0.5)
      for i, s in ipairs(E.GetGuide().steps) do
        if s.title == 'Cloth: Tinker Town and Mystic Ward • wool' then E.SkipUpTo(i); break end
      end
      stub.advance(0.5); emit(live())`);
    results.push([`Wool in bags: ${wool}`, [next], ['15 • GO DO THE HALL OF THANES NOW']]);
  }
  for (const [scenario, actual, expected] of results) {
    console.log(scenario, actual.join(' → '));
    assert.deepEqual(actual, expected, scenario);
  }
  console.log('Express entry, level changes and optional wool passed.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
