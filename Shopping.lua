-- Polestar's default shopping list scans the entire guide and ignores short farms.
-- Keep its AH window, search, town reminders and item checks, but plan one outing.
local P = Polestar
local A, U = P.AuctionBuys, P.UI and P.UI.AuctionBuys
if not (A and A.List and A.Judge and A.Changed and U and U.CheckGuide) then return end

local E, Q, C, M = P.Engine, P.QuestDB, P.Compat, P.Materials
local guides = {
    ["sidequest-express/alliance-v2"] = true,
    ["sidequest-express/dungeons"] = true,
}
local STEPS = 12
local originalList, originalCheck = A.List, U.CheckGuide
local cache = {}
local function express()
    local guide = E.GetGuide()
    if guide and guides[guide.id] then return guide end
end

-- Only the town reminder and the AH itself should interrupt the run.
function U.CheckGuide(id)
    if guides[id] then return false end
    return originalCheck(id)
end

-- The stock explanation says every item takes a long time to farm.
local advice = "Buy what you’re missing for nearby quests, or gather it along the way."
local card, layout = U.CardModel, U.Layout
function U.CardModel(kind, list, town)
    local model = card(kind, list, town)
    if express() then model.route = advice end
    return model
end
function U.Layout()
    layout()
    local frame = PolestarAuctionBuys
    if frame and frame:IsShown() and express() and #A.List("all") > 0 then
        local search = M.AuctionFrame() and M.CanSearch()
        frame.Hint:SetText(search and advice .. " Search fills in the quantity. You confirm each purchase." or advice)
    end
end

-- Judge still handles binding, uncached items, gathering and crafted goods.
-- For a short farm, check the same binding and vendor exclusions before listing it.
local function reason(id, count)
    local why, kills, skill = A.Judge(id, count)
    if why ~= false then return why, kills, skill end
    local item = Q.ItemRecord(id)
    if not item or item[2] == 0 or item[4] <= 0 or C.ItemKind(id) == 12 then return false end
    local objects = 3 + 2 * item[2]
    if #item > objects + 2 * item[objects] then return false end
    local bind = C.ItemBinding(id)
    if bind == 0 or bind == 2 or bind == 3 then
        return "farm", math.ceil(count * 100 / item[4])
    end
    return false
end

-- Optional-only errands (including cloth donations) stay optional even in the log.
local required
local function questIndex(steps)
    local index = {}
    for _, step in ipairs(steps) do
        for _, goal in ipairs(step.goals) do
            local q = goal.quest
            if q and not index[q] then index[q] = not (step.optional or goal.optional) end
        end
    end
    return index
end

local function plan(steps, live, level, scope)
    local seen, items, order = {}, {}, {}
    local function add(q)
        if seen[q] or E.IsQuestSkipped(q) or C.IsQuestCompleted(q) then return end
        seen[q] = true
        local record = Q.QuestRecord(q)
        local objectives = record and record[Q.F.OBJ]
        if type(objectives) ~= "table" then return end
        if not C.IsOnQuest(q) and ((record[Q.F.MIN] or 0) > level or (record[Q.F.LEVEL] or 0) > level + 2) then return end
        for i = 1, #objectives, 3 do
            local id = objectives[i + 1]
            if objectives[i] == 2 and not Q.HandsOver(q, id) then
                local row = items[id]
                if not row then
                    row = { item = id, count = 0, quests = {} }
                    items[id] = row
                    order[#order + 1] = row
                end
                row.count = row.count + (objectives[i + 2] or 1)
                row.quests[#row.quests + 1] = { id = q, title = Q.GetQuestTitle(q) }
            end
        end
    end

    -- Count playable steps, not the other races' starting zones or gated branches.
    local remaining = STEPS
    for s = live, #steps do
        local step = steps[s]
        if not step.optional and E.Applies(s) then
            for i, goal in ipairs(step.goals) do
                if goal.quest and not goal.optional and E.Applies(s, i) then add(goal.quest) end
            end
            remaining = remaining - 1
            if remaining == 0 then break end
        end
    end
    required = required or questIndex(steps)
    for _, q in ipairs(C.GetLogQuests()) do
        if required[q] or (scope == "all" and required[q] == nil) then add(q) end
    end

    local result = { list = {}, held = {}, waiting = {} }
    for _, row in ipairs(order) do
        local id = row.item
        row.why, row.kills, row.skill = reason(id, row.count)
        if row.why == nil then
            result.waiting[id] = true
        elseif row.why then
            row.have = M.Have(id)
            result.held[id] = row.have
            row.need = row.count - row.have
            if row.need > 0 then
                row.name = C.GetItemName(id) or Q.ItemRecord(id)[1]
                result.list[#result.list + 1] = row
            end
        end
    end
    return result
end

function A.List(scope)
    local guide = express()
    if not guide then return originalList(scope) end
    if not A.On() or M.SelfFound() then return {}, false end
    if not Q.IsLoaded() then return {}, Q.IsWanted() end
    local live, level = E.GetLiveStep(), C.GetPlayerLevel()
    if not live or not level then return {}, false end
    scope = scope == "guide" and "guide" or "all"
    local hit = cache[scope]
    if not hit or hit.live ~= live or hit.level ~= level then
        hit = plan(guide.steps, live, level, scope)
        hit.live, hit.level = live, level
        cache[scope] = hit
    end
    return hit.list, next(hit.waiting) ~= nil
end

-- The native list's empty-cache optimization can suppress a step or bag refresh.
-- Ask for its debounced UI update only when our own list could have changed.
local function invalidate()
    if not next(cache) then return end
    cache = {}
    A.Changed()
end
local function recount()
    for _, hit in pairs(cache) do
        for id, have in pairs(hit.held) do
            if M.Have(id) ~= have then return invalidate() end
        end
    end
end
P.On("GUIDE_CHANGED", function() required = nil; invalidate() end)
for _, msg in ipairs({ "STEP_CHANGED", "QUESTDB_STARTED", "CODEX_LOADED", "NAMES_LOADED" }) do P.On(msg, invalidate) end
for _, event in ipairs({ "PLAYER_LEVEL_UP", "QUEST_ACCEPTED", "QUEST_REMOVED", "QUEST_TURNED_IN", "SKILL_LINES_CHANGED" }) do
    P.RegisterEvent(event, invalidate)
end
P.RegisterEvent("GET_ITEM_INFO_RECEIVED", function(_, id)
    for _, hit in pairs(cache) do
        if hit.waiting[id] then return invalidate() end
    end
end)
P.RegisterEvent("PLAYER_REGEN_ENABLED", function()
    for _, hit in pairs(cache) do
        if next(hit.waiting) then return invalidate() end
    end
end)
P.RegisterEvent("BAG_UPDATE_DELAYED", recount)
P.On("MATERIALS_COUNTS", recount)
