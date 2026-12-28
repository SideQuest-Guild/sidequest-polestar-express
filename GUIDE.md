# SideQuest Express · WoW Forever Alliance

Install [Polestar](https://www.curseforge.com/wow/addons/polestar) and its Forever data. While logged out, extract the SideQuest Express ZIP to `World of Warcraft/_forever_/Interface/AddOns/`. Enable `PolestarPack_SideQuestExpress` and `SideQuestPace`. Open `/polestar guides` and choose **Community guides → SideQuest Express**. Each route saves progress separately.

## Dungeon Only: 13–60

Start at 13 in Ironforge or join at your current level. Leave Polestar’s optional dungeon setting alone. This guide runs even with **Skip dungeons** selected. It goes outdoors for quest pickups, unlocks, travel and hand-ins, not for filler XP.

- Take the listed quests before zoning in. If a group is ready, skip a long unlock at its first pickup. Check the run tips for quests that start inside or from loot.
- Check off the clear after the run. Turn in ready quests before resetting. If a drop or boss is missing, finish it on a repeat or use **Go to…** to return to the hand-in later.
- Repeat until the level goal clears. Rested XP, food, the Cozy Sleeping Bag and group pace all affect how many runs you need. Use **Go to…** to change dungeons instead of resetting progress.
- From 50, prepare Sunken Temple and split Blackrock Depths into prison and city runs. Repeat to 55 if needed. At 59, try Shaper’s Terrace, then the Spires if you still need XP. The guide stops at 60.

Route references: [NOHITJEROME’s dungeon leveling breakdown](https://www.youtube.com/watch?v=hJCMyKDDvkk), [the 13–40 run log](https://www.reddit.com/r/wowforever/comments/1yd1gh1/level_40_almost_exclusively_through_dungeons_61/) and [the 50–60 discussion](https://www.reddit.com/r/wowforever/comments/1yhyiyo/comment/19txsat5iijfm/). The run counts were individual experiences, not requirements.

## Alliance Express: 1–60

If you’re upgrading from 1.1, select the guide once. Version 1.2 uses a new guide ID. A fresh selection at level 13 or 14 starts at the Jansen Stead in Westfall. From 15 onward the guide picks a hub based on your level. If you’ve already cleared it, use **Go to…** and search for the next hub by name. Leveling up during a run does not restart the guide.

- **Skyborne:** Go south from the Ursera den to Hanaa Nightwind. Pick up Al’Aketh Thugs before entering the camp. Finish the skycutter and portal quests before joining the mainland route.
- **Dwarf Shaman:** Take Teo’s quest in Anvilmar. Collect the pendants during the valley loop, return to Teo, then follow the Earth Sapta and spirit arrows. Take the quartz back to Teo.
- **Riverglades:** A fresh start at 41–44 takes you through Blackrock Pass north of Lakeshire. Already in Riverglades at 38–44? Start with Scout Bolain. Take his message to Southern Watch, then visit Turner’s Logging Camp **before** clearing the gnolls so you can collect saw blades during the kills. Work east through Farholde Keep to Powderfuse Port. Turn in the first Eastsea jobs before boarding the ships. Finish the Western Front and return to the keep.
- **Later starts:** At 47 start at Aerie Peak, at 48 at Thorium Point, at 49 with Torwa Pathfinder, and at 53 in Everlook. The Plaguelands route starts at Chillwind Camp. Mount Hyjal and Silithus finish the run. Stop on 60.

## Auction House

Open `/polestar ah` to see what you’re missing for active quests and the next 12 applicable steps. Express includes quick drops like Chunk of Boar Meat and Crag Boar Rib. It skips future quests until you meet their minimum level and are within two levels of the quest. The reminder appears near an auctioneer, not when you open the guide. Buying is optional.

## What to skip

Skip the Hall of Thanes and other instances unless your group is ready. Donate cloth only if you have it. Collect optional drops like pirate hats while doing the other jobs in camp. Don’t stay for the last drop or keep an unfinished optional quest when you leave the zone.

**Sweep** rows name nearby mobs for extra XP. They only appear with the related quest in your log and below the planned XP bar. Pick single targets within one level of you. Stop at the listed count, when the row clears, or after ten minutes, whichever comes first. Check off a remaining manual row before moving on. Don’t wait on respawns. If a chain is unavailable on a late start, skip its follow-ups too.

## Check your pace

`/sqxp left` reports XP to the next level. `/sqxp left 60` reports XP to cap. Use `/sqxp solo` for an outdoor sample of at least ten minutes or `/sqxp run` before traveling to an instance. Include travel and waits. Use `/sqxp stop` before quest hand-ins for both samples. `/sqxp pace` shows the current sample, `/sqxp history` shows past samples and `/sqxp cancel` discards the current one.

## Route data

Edit `guides/dungeons.guide` for Dungeon Only and `guides/express.guide` for Alliance Express. `QUESTS.tsv` indexes the latter’s steps, conditions and rewards. `COMPARISON.tsv` retains the quest selection and drop evidence. `CAMPS.tsv` is a reference for individual mobs, not an itinerary.

`XP.tsv` projects full solo runs from level 1. It credits hand-ins once, discounts overleveled quests and estimates combat from objective counts and expected drops. For Defenders of Darrowshire it counts one level-54 ghoul per spirit. It excludes dungeon rewards, optional donations, rested XP and exploration bonuses. The sweep columns are **part of** combat XP, not extra credit. The projection assumes the listed pulls are available and completed. Competition, drops, party XP, missed prerequisites and starting midway can change the result. It is not a timed playthrough.

If you’re still short after the Cenarion Hold hand-ins, the guide points west to the dredgers and the Twilight camp. Those last two steps are outside the projection and disappear at 60.

## Build

With the [Polestar](https://github.com/Polestar-Guides/polestar) checkout, release Forge binary and Forever reference data, run `python3 release.py --polestar /path/to/polestar` and `node test_entry.cjs /path/to/polestar`. Install the `dist/SideQuest-Express-*.zip` bundle, which contains both addons and the editable guide.
 
When you change either guide or `pack.json`, commit the refreshed `compiled/express.zip` too. CI checks its source fingerprint, builds the bundle with `python3 release.py --from-compiled` and runs the addon in Polestar’s Lua test environment. This avoids distributing the local game database.

To publish, update the version in `pack.json` and `SideQuestPace/SideQuestPace.toc`, rebuild, push to `main` and wait for CI. Push the matching `vX.Y.Z` tag or publish the matching GitHub release. The workflow tests the tagged commit and uploads the same bundle to GitHub and CurseForge project 1873667. GitHub prereleases go to the beta channel. `CF_API_KEY` is a repository Actions secret.

SideQuest adapted the Alliance quest instructions from Polestar Guides 0.4.4.2, © 2026 The Polestar authors. See `LICENSE` for GPL-3.0-only terms and the pack’s `LICENSE-DATA.txt` for data credits.
