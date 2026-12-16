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
      assert(E.SetGuide('sidequest-express/alliance-v2'))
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
  for (const [level, title] of [[1, 'Before the first pull'], [13, 'The Jansen Stead'],
      [14, 'The Jansen Stead'], [15, 'Ironforge • Tinker Town'],
      [28, 'First Mate Fitzsimmons'], [37, 'Southshore'], [41, 'Scout Bolain'],
      [42, 'Scout Bolain'], [43, 'Scout Bolain'], [44, 'Scout Bolain'],
      [48, 'Thorium Point'], [49, 'Torwa Pathfinder'], [50, 'Nethergarde Keep'],
      [53, 'Everlook'], [60, 'finished']]) {
    results.push([`Level ${level}`, start(level), [title]]);
  }
  for (const [race, first] of [['Human', 'Northshire Abbey'], ['Dwarf', 'Sten Stoutarm'],
      ['Gnome', 'Sten Stoutarm'], ['NightElf', 'Aldrassil'], ['Skyborne', 'Thendal Grove']]) {
    results.push([`${race} start`, start(1, `w.race, w.raceName = '${race}', '${race}'`,
        'E.SkipUpTo(2); stub.advance(0.5); emit(live())'), ['Before the first pull', first]]);
    results.push([race, start(47, `w.race, w.raceName = '${race}', '${race}'; w.items[2592] = 120`,
        'w.setLevel(48); stub.advance(0.5); emit(live())'), ['Aerie Peak', 'Aerie Peak']]);
  }
  // v1.1.1 saved the two wool visits at absolute indices 162 and 173.
  for (const stop of [162, 173]) {
    const saved = `local skipped = {}
      for i = 1, ${stop - 1} do skipped[i] = true end
      PolestarCharDB = { schema = 1, skipped = { ['sidequest-express/alliance'] = skipped } }`;
    results.push([`Resume at ${stop}`, start(47, '', '', saved), ['Aerie Peak']]);
  }
  for (const wool of [0, 59, 60, 120]) {
    // Approach the Ironforge visit on an existing run, not via the fresh-start jump.
    const [, next] = start(14, `w.items[2592] = ${wool}`, `
      w.setLevel(15); stub.advance(0.5)
      for i, s in ipairs(E.GetGuide().steps) do
        if s.title == 'Cloth: Tinker Town and Mystic Ward • wool' then E.SkipUpTo(i); break end
      end
      stub.advance(0.5); emit(live())`);
    results.push([`Wool in bags: ${wool}`, [next], ['Valley of Kings']]);
  }
  const sky = 'w.race, w.raceName = "Skyborne", "Skyborne"; ';
  results.push(['Still on the island', start(16, sky + 'w.setZone("Zephras Isle")'), ['Thendal Grove']]);
  results.push(['High Order exit', start(17, sky + 'w.accept(94946, {})'), ['Denaaris Stargale']]);
  for (const level of [38, 39, 40, 41, 44]) {
    results.push([`Already in Riverglades at ${level}`, start(level, 'w.setZone("Riverglades")'), ['Scout Bolain']]);
  }
  const [, sweep, afterDing] = start(18, 'w.accept(124, {10, 6})', `
    for i, step in ipairs(E.GetGuide().steps) do
      if step.title == "Sweep • Redridge Brute" then
        E.SkipUpTo(i); stub.advance(0.5); emit(live())
        w.setLevel(19); stub.advance(0.5); emit(live())
        break
      end
    end`);
  assert.equal(sweep, 'Sweep • Redridge Brute');
  assert.notEqual(afterDing, sweep, 'No extra kills after reaching pace');
  const [, ...pins] = start(1, '', `
    for _, step in ipairs(E.GetGuide().steps) do
      for _, g in ipairs(step.goals) do
        assert(g.t ~= "level", "Bare level gate: " .. step.title)
        if g.quest == 94931 and g.t == "collect" or g.item == 276145 then
          assert(g.x and g.y and g.map, step.title .. ": missing item arrow")
        end
        if g.t == "kill" and (g.quest == 92544 or g.quest == 98512)
            or g.quest == 94373 or g.quest == 94374 or g.quest == 94375 or g.item == 6635
            or g.t == "accept" and g.quest == 95147 then
          assert(g.x and g.y and g.map, step.title .. ": missing arrow")
          emit(g.t .. ":" .. (g.item or g.npc or g.quest) .. "@" .. g.map)
        end
      end
    end`);
  results.push(['Earth Totem, Skyborne kills and Riverglades arrows', pins, [
    'accept:257446@1426', 'collect:264356@1426', 'turnin:257446@1426', 'accept:257446@1426',
    'use:6635@1426', 'turnin:5891@1426', 'accept:5891@1426', 'turnin:257446@1426',
    'kill:251145@2521', 'kill:251448@2521', 'kill:256935@2521', 'kill:254626@2521',
    'accept:260026@2548',
  ]]);
  for (const [scenario, actual] of results) console.log(scenario, actual.join(' → '));
  for (const [scenario, actual, expected] of results) assert.deepEqual(actual, expected, scenario);
  console.log('Express entry, level changes, optional wool and quest arrows passed.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
