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

const dungeons = 'sidequest-express/dungeons';
function start(level, setup = '', after = '', saved = '', guide = 'sidequest-express/alliance-v2') {
  const result = runAddon({
    stubs: ['stub_world.lua'],
    before: `local w = stub.world; w.level = ${level}; ${setup}`,
    addons: [{ name: 'Polestar', files: ['Core/Core.xml'] }, { name, dir: path.join(temp, name) }],
    saved: { Polestar: `PolestarDB = { schema = 1, settings = { behavior = { autoSelectGuide = false } } }
      ${saved}` },
    script: `stub.login(); stub.fire('QUEST_LOG_UPDATE'); stub.advance(0.5)
      local E = Polestar.Engine
      assert(E.SetGuide('${guide}'))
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
  // Even the default "skip dungeons" preference must allow this dedicated route.
  const brackets = [13, 16, 18, 20, 22, 24, 26, 28, 30, 32, 35, 37, 38, 39, 40,
                    42, 44, 46, 48, 50, 52, 55, 56, 57, 58, 59, 60];
  for (let level = 13; level < 60; level++) {
    const next = brackets.find(n => n > level);
    const [title, bracket, target] = start(level, '', `
      local current, liveStep = 0, assert(E.GetLiveStep())
      for i, step in ipairs(E.GetGuide().steps) do
        if i <= liveStep then current = tonumber(step.title:match('^(%d+) •')) or current end
        if i >= liveStep then
          for _, g in ipairs(step.goals) do
            if g.t == 'level' then emit(current); emit(g.level); return end
          end
        end
      end`, '', dungeons);
    assert.equal(bracket, brackets[brackets.indexOf(next) - 1], `Level ${level} entered ${title}`);
    assert.equal(target, next, `Next repeat checkpoint at ${level}`);
  }
  results.push(['Dungeon cap', start(60, '', '', '', dungeons), ['finished']]);
  const [, ...terrace] = start(59, '', `
    local function goal() return E.GetGuide().steps[E.GetLiveStep()].goals[1] end
    assert(goal().quest == 95924 and goal().map == 1455)
    w.accept(95924, {1}); stub.advance(0.5)
    assert(goal().quest == 95925)
    w.accept(95925, {1}); stub.advance(0.5)
    assert(goal().t == "task" and goal().map == 1449 and goal().x and goal().y)
    local run = E.GetLiveStep()
    w.finish(95925); stub.advance(0.5)
    assert(E.GetLiveStep() == run)
    E.ToggleGoal(run, 1); stub.advance(0.5)
    assert(goal().t == 'turnin' and goal().map == 1455)
    emit(goal().quest)
    w.setLevel(60); stub.advance(0.5)
    emit(live())`, '', dungeons);
  results.push(['Terrace: only ready returns, stop at 60', terrace, [95925, 'finished']]);
  const [, ...progress] = start(51, '', `
    for i, step in ipairs(E.GetGuide().steps) do
      if step.title == 'Repeat • Sunken Temple or Maraudon' then E.SkipUpTo(i); break end
    end
    stub.advance(0.5); emit(live())
    w.setLevel(52); stub.advance(0.5)
    local first = E.GetGuide().steps[E.GetLiveStep()].goals[1]
    assert(first.quest == 3702 and first.map == 1455)
    w.accept(3702, {1}); stub.advance(0.5)
    local step = live()
    assert(E.SetGuide('sidequest-express/alliance-v2')); stub.advance(0.5)
    assert(live() ~= step)
    assert(E.SetGuide('${dungeons}')); stub.advance(0.5)
    emit(live())`, '', dungeons);
  results.push(['Repeat auto-advances and survives guide switches', progress,
    ['Repeat • Sunken Temple or Maraudon', 'High Seat • Thaurissan’s history']]);
  // Load the full quest and auction UI against the packaged route, not just Core.
  for (const race of ['Dwarf', 'Gnome', 'Human']) {
    const { emitted } = runAddon({
      stubs: ['stub_world.lua', 'stub_quests.lua'],
      before: `stub.world.race, stub.world.raceName = '${race}', '${race}'`,
      addons: ['Polestar', { name, dir: path.join(temp, name) }],
      login: true,
      script: `
        local w, P = stub.world, Polestar
        local Q, E, A, U = P.QuestDB, P.Engine, P.AuctionBuys, P.UI.AuctionBuys
        Q.AddChunk("quests", 22, 384, [[

22	'Goretusk Liver Pie;12;9;77;;1;235;235;;;;{2,723,8;1436
38	'Westfall Stew;13;9;77;;1;235;235;;36;;{2,729,3,2,730,3,2,731,3,2,732,3;1436
86	'Pie for Billy;6;5;77;;1;247;246;;85;;{2,769,4;1429
150	'Murloc Poachers;20;20;77;;1;381;381;;;;{2,1468,8;1433
317	'Stocking Jetsteam;6;2;77;;1;1378;1378;;;;{2,769,4,2,6952,2;1426
384	'Beer Basted Boar Ribs;7;5;77;;1;1267;1267;;;;{2,2886,6,2,2894,1;1426
]])
        Q.AddChunk("items", 723, 6952, [[

723	'Goretusk Liver;1;547;37.5;0
729	'Stringy Vulture Meat;1;154;36;0
730	'Murloc Eye;1;127;50;0
731	'Goretusk Snout;1;157;39.7;0
732	'Okra;1;115;43.2;0
769	'Chunk of Boar Meat;1;119;76.8;0
1468	'Murloc Fin;1;1418;44.7;0
2886	'Crag Boar Rib;1;1689;41.6;0
2894	'Rhapsody Malt;0;0;1247
6952	'Thick Bear Fur;1;1128;37.5;0
]])
        Q.SetMeta({})
        for _, id in ipairs({723, 729, 730, 731, 732, 769, 1468, 2886, 2894, 6952}) do
          w.itemInfo[id] = {name = Q.ItemRecord(id)[1], classID = id == 6952 and 12 or 7}
        end
        local guide = 'sidequest-express/alliance-v2'
        assert(E.SetGuide(guide))
        stub.advance(5)
        local function need(id)
          for _, row in ipairs(A.List("all")) do if row.item == id then return row.need end end
          return 0
        end
        local function approach(q)
          for s, step in ipairs(E.GetGuide().steps) do
            for i, goal in ipairs(step.goals) do
              if goal.t == 'accept' and goal.quest == q and E.Applies(s, i) then
                E.SkipUpTo(s); stub.advance(0.5); return
              end
            end
          end
          error("No applicable pickup for " .. q)
        end
        assert(#A.List("all") == 0 and not U.CheckGuide(guide), "No shopping on fresh start")
        w.setLevel(6)
        local human = w.race == "Human"
        -- Billy offers Pie for Billy only after Lost Necklace.
        if human then w.turnIn(85) end
        w.itemInfo[769].uncached = true
        approach(human and 86 or 384)
        assert(need(769) == 0 and select(2, A.List("all")), "Wait for item data")
        w.itemArrives(769)
        assert(need(769) == 4 and need(2886) == (human and 0 or 6), "Only this race's ingredients")
        assert(need(2894) == 0 and need(6952) == 0, "No vendor malt or quest-bound fur")
        assert(not U.CheckGuide(guide) and need(1468) == 0, "No guide-open popup or level-20 shopping")
        P.UI.ClassToast.Hide()
        assert(not U.CheckTown(), "No reminder away from an auctioneer")
        local near, loaded = P.Nav.nearby.Near, P.Codex.IsLoaded
        P.Codex.IsLoaded = function() return true end
        P.Nav.nearby.Near = function() return {map = 1455}, 15 end
        assert(U.CheckTown() and P.UI.ClassToast.current.kind == "auctionTown", "Show supplies near an auctioneer")
        P.UI.ClassToast.Hide()
        assert(not U.CheckTown(), "Only one reminder per visit")
        P.Nav.nearby.Near, P.Codex.IsLoaded = near, loaded
        AuctionHouseFrame = CreateFrame("Frame", nil, UIParent)
        AuctionHouseFrame:Show(); stub.fire("AUCTION_HOUSE_SHOW"); stub.advance(0.5)
        local f = assert(PolestarAuctionBuys)
        local function displayed(text)
          for _, r in ipairs(f.rows) do if r:IsVisible() and r.Title:GetText() == text then return true end end
        end
        assert(f:IsShown() and displayed("4 Chunk of Boar Meat"), "AH shows four meat")
        if not human then assert(displayed("6 Crag Boar Rib"), "AH shows six ribs") end
        w.addItem(769, 3); stub.advance(0.6)
        assert(displayed("1 Chunk of Boar Meat"), "Only the shortfall")
        w.addItem(769, 1); stub.advance(0.6)
        assert(not displayed("1 Chunk of Boar Meat") and need(769) == 0, "Remove fully stocked item")
        stub.fire("AUCTION_HOUSE_CLOSED"); AuctionHouseFrame:Hide()
        w.setLevel(13); approach(22)
        assert(need(723) == 8 and need(729) == 3 and need(731) == 3 and need(732) == 3, "Westfall recipes once each")
        w.setLevel(20); stub.advance(0.5)
        assert(need(1468) == 0, "Right level but still in Westfall")
        w.setLevel(19); approach(150)
        assert(need(1468) == 0, "Even at Baren, wait for the quest minimum")
        w.setLevel(20); stub.advance(0.5)
        assert(need(1468) == 8, "Show fins at Dockmaster Baren")
        w.turnIn(150); stub.advance(0.5)
        assert(need(1468) == 0, "Hide completed quest")
        assert(E.SetGuide('${dungeons}')); stub.advance(0.5)
        assert(not U.CheckGuide('${dungeons}'), "No surprise shopping popup on dungeon entry")
        emit(true)`,
    });
    results.push([`${race} AH shopping and timing`, emitted, [true]]);
  }
  for (const [scenario, actual] of results) console.log(scenario, actual.join(' → '));
  for (const [scenario, actual, expected] of results) assert.deepEqual(actual, expected, scenario);
  console.log('Express and Dungeon Only entry, level changes, quest arrows, hand-ins and AH shopping passed.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
