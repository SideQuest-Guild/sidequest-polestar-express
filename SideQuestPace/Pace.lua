-- Total XP at the start of each level, not XP to the next level.
local at = {
    0, 400, 1300, 2700, 4800, 7600, 11200, 15700, 21100, 27600,
    35200, 44000, 54100, 65500, 78400, 92800, 108800, 126500, 145900, 167200,
    190400, 215600, 242900, 272300, 304000, 338000, 374400, 413300, 454700, 499000,
    546400, 597200, 651700, 710300, 773100, 840200, 911800, 987900, 1068700, 1154400,
    1245100, 1340900, 1441900, 1548200, 1660000, 1777500, 1900700, 2029800, 2164900, 2306100,
    2453600, 2607500, 2767900, 2935000, 3108900, 3289700, 3477600, 3672600, 3874900, 4084700,
}
local active
local function report(text)
    print("SideQuest: " .. text)
end

local function snapshot()
    local level = UnitLevel("player")
    if level == 60 then return level, at[60] end
    if not at[level] or UnitXPMax("player") ~= at[level + 1] - at[level] then
        report("Level data unavailable or XP curve differs. Check the live bar.")
        return
    end
    return level, at[level] + UnitXP("player")
end

local function describe(row)
    return ("%s L%d: %d XP in %.1f min (%.0f XP/min)"):format(
        row.mode, row.level, row.xp, row.seconds / 60, row.rate)
end

SLASH_SIDEQUESTPACE1 = "/sqxp"
SlashCmdList.SIDEQUESTPACE = function(text)
    local cmd, arg = text:lower():match("^%s*(%S*)%s*(.-)%s*$")
    SideQuestPaceLog = SideQuestPaceLog or {}
    local log = SideQuestPaceLog
    if cmd == "history" then
        if #log == 0 then report("No finished samples.") end
        for i = math.max(1, #log - 4), #log do report(describe(log[i])) end
        return
    end
    if cmd == "cancel" then active = nil; report("Timer cleared."); return end
    local level, xp = snapshot()
    if not level then return end
    local now = GetTime()
    if cmd == "solo" or cmd == "run" then
        if active then report("Use /sqxp stop or /sqxp cancel first."); return end
        if level == 60 then report("Already 60."); return end
        active = {mode = cmd, level = level, xp = xp, start = now, date = time(), zone = GetRealZoneText()}
        report(cmd .. " started. Include waits and travel. Stop before quest hand-ins.")
        return
    end
    if cmd == "stop" or cmd == "pace" then
        if not active then report("Start with /sqxp solo or /sqxp run."); return end
        local seconds = now - active.start
        if seconds <= 0 or xp < active.xp then report("No valid interval yet."); return end
        local gained = xp - active.xp
        local row = {mode = active.mode, level = active.level, zone = active.zone, date = active.date,
            xp = gained, seconds = seconds, rate = gained * 60 / seconds, finish = level}
        report(describe(row))
        if row.mode == "run" then
            local ref
            for i = #log, 1, -1 do
                if log[i].mode == "solo" and log[i].finish == row.level and log[i].seconds >= 600 then
                    ref = log[i]; break
                end
            end
            if not ref then report("No 10-minute outdoor sample ending at the start level.")
            elseif row.rate > ref.rate then report("Faster than outdoors. Recheck mob levels and reset limits.")
            else report("No faster than outdoors. Leave for the named camp.") end
        end
        if cmd == "stop" then
            if #log >= 100 then table.remove(log, 1) end
            log[#log + 1] = row
            active = nil
        end
        return
    end
    if cmd == "" or cmd == "left" then
        local goal = arg == "" and math.min(level + 1, 60) or tonumber(arg)
        if not at[goal] then report("Use /sqxp left 1-60."); return end
        local left = math.max(0, at[goal] - xp)
        report(("%d XP left to %d."):format(left, goal))
        return
    end
    report("/sqxp solo | run | pace | stop | cancel | history | left [level]")
end
