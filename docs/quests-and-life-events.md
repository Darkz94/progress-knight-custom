# Quests & Contracts and Random Life Events

## Contracts

Open the **Contracts** tab to accept up to **3** jobs at once. The launch catalog has **13** contracts, with objectives such as:

- Work in a particular profession for a specified number of **in-game days**
- Gain skill levels **after** accepting a training contract
- Earn a certain amount of coins **from normal jobs** after accepting

Work and earning progress is recorded only by the normal in-browser active game update loop; rewards from events or other contracts do not count as earned job income. Taking a contract does not alter the player's selected job or automate progress.

When an objective is finished, **claim the reward manually** in the Contracts tab. Rewards are one-time coin payments, and each contract can be claimed **once per life**. The player may abandon an unfinished contract and reaccept it later, but all progress on that abandoned contract is lost. Completing or abandoning frees an active slot.

Contracts have different reward tiers and some require unlocked careers or skills. They do not award equipment, XP, extra lifespan or rebirth currency.

## Life Events

Open **Life Events** for encounters and choices, or use the alert in the left sidebar when an event is pending.

- Seven event stories in the initial pool
- One encounter can be pending at a time
- Encounters are triggered after approximately **270 active in-game days**, not elapsed real-world time
- More encounters become available after reaching related career or skill requirements
- Different choices can earn a modest one-time coin reward, spend coins on an optional temporary training bonus, or decline
- A choice that would leave the character with negative coins is disabled
- Training bonuses give **+6% to +15%** job or skill XP, lasting 80–130 in-game days depending on the event
- Only one event training bonus can be active; a new choice **replaces** the previous bonus, not stacks it
- The XP bonus uses existing XP multipliers. It **does not** alter income, lifespan or time speed

Events are offered by the existing active game loop and remain pending if the player closes the tab, pauses, or quits the game. Nothing resolves automatically during absence.

## Rebirth

After rebirth, the active/claimed-this-life contract records, pending event and temporary training bonus are reset. The next encounter is scheduled relative to the newly reborn character's age. The lifetime count of claimed contracts and resolved encounters stays available for statistics.

Existing achievements, study plans, original max levels and evil/rebirth rules follow their original design and are unchanged.

## Save compatibility

The browser storage key stays **`gameDataSave`**. Saves use **`saveVersion: 4`**.

Legacy versions 0, 1, 2 and 3 migrate into the current version. The migration preserves existing coins, age, job and skill XP/levels/max levels, evil, rebirth history, automation, equipment and achievements; it initializes contract and event state for players who have never used these features.

A **write-once** recovery copy of a version-3 save is made before any version-4 autosave under `pk-save-backup-v3`. Previous backups (v0, v1, v2) are left untouched. All four backup versions can be downloaded in **Settings → Save & backup**.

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

This is Phase 5 of the development roadmap. Future Properties & Businesses and Companions will be developed separately.
