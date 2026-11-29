# Quests & Contracts and Random Life Events

## Contracts

Open the **Contracts** tab to accept up to **3** jobs at once. The catalog has **13** contracts. Each new offer calculates its target and reward from the character's **current relevant skill level**. The higher the level, the larger the reward. Some high-level skill goals require fewer additional levels so that they remain achievable. Objectives include:

- Work in a particular profession for a specified number of **in-game days**
- Gain skill levels **after** accepting a training contract
- Earn a certain amount of coins **from normal jobs** after accepting

Each accepted offer snapshots its exact goal, payout and relevant skill level. Raising your skill afterwards does not change an accepted deal; contracts already accepted before this update retain their original requirements and rewards. Work and earning progress is recorded only by the normal in-browser active game update loop; rewards from events or other contracts do not count as earned job income. Taking a contract does not alter the player's selected job or automate progress.

When an objective is finished, **claim the reward manually** in the Contracts tab. Rewards are one-time coin payments, and each contract can be claimed **once per life**. The player may abandon an unfinished contract and reaccept it later, but all progress on that abandoned contract is lost. Completing or abandoning frees an active slot.

Contracts have different reward tiers and some require unlocked careers or skills. They do not award equipment, XP, extra lifespan or rebirth currency.

## Life Events

Open **Life Events** for encounters and choices, or use the alert in the left sidebar when an event is pending.

- Seven event stories in the initial pool
- One encounter can be pending at a time
- Encounters are triggered after approximately **270 active in-game days**, not elapsed real-world time
- More encounters become available after reaching related career or skill requirements
- New event rewards and paid training choices scale with the player's **current gross income/day** (job plus operating businesses) at the moment an encounter appears; the amount is snapshotted and does not change after a promotion, pause or reload
- Previously pending encounters retain their original coin amounts
- Different choices can earn a one-time currency reward, spend currency on an optional temporary training bonus, or decline
- A choice that would leave the character with negative coins is disabled
- Training bonuses give **+6% to +15%** job or skill XP, lasting 80–130 in-game days depending on the event
- Only one event training bonus can be active; a new choice **replaces** the previous bonus, not stacks it
- The XP bonus uses existing XP multipliers. It **does not** alter income, lifespan or time speed

Events are offered by the existing active game loop and remain pending if the player closes the tab, pauses, or quits the game. Nothing resolves automatically during absence.

## Rebirth

After rebirth, the active/claimed-this-life contract records, pending event and temporary training bonus are reset. The next encounter is scheduled relative to the newly reborn character's age. The lifetime count of claimed contracts and resolved encounters stays available for statistics.

Existing achievements, original max levels and evil/rebirth rules follow their original design. Study Planner has been removed; the original Auto-learn and manual skill exclusions remain.

## Save compatibility

The browser storage key stays **`gameDataSave`**. The current schema is **`saveVersion: 5`**. Contract terms and income snapshots are additive optional fields, so an additional migration is unnecessary.

Legacy versions 0, 1, 2, 3 and 4 migrate into the current version. The migration preserves existing coins, age, job and skill XP/levels/max levels, evil, rebirth history, automation, equipment and achievements; it initializes contract and event state for players who have never used these features.

Existing versioned recovery backups (v0–v4) remain untouched and downloadable from **Settings → Save & backup**. New event-income snapshots and contract terms are preserved through reload/import.

Unrecognized or future-version saves do not overwrite the existing data. Unknown contract and event IDs are ignored when saved data is loaded.

## Offline progression remains prohibited

No offline time calculations, aging, job income, contract progress, event rewards, or XP are added. Changes occur only when the existing live game tick advances in-game days or the player actively clicks a claim/choice.

## Quality checks

Run `node --test tests/*.test.mjs`. GitHub Actions also checks JavaScript syntax and includes tests for:

- Contract slot limit, prerequisites, progress, claims and nonrepeatable rewards
- Skill progress tracked only after acceptance
- Event frequency, pending state, choice cost validation and XP bonus expiry
- Save upgrades and cross-life persistence
- No background timers or wall-clock catch-up
- Original career, equipment, rebirth and achievement regressions

The contract and event systems now scale to the player's current progression and income. Businesses and Companions were introduced separately in Phase 6.
