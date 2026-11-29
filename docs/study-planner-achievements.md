# Historical: Study Planner & Achievements (Phase 3)

**Current note:** The Study Planner tab, controls and behaviour were removed at the player's request. Original Auto-learn (lowest-level available skill with manual skip checkboxes) is active again. Achievements remain available and retain their earned records. The section below documents the retired feature for historical reference; it is **not an active game feature**.

This document originally described two optional, save-compatible features in **Progress Knight Custom**.

## Study Planner

Use the **Study Planner** tab. Every skill has:

- **Priority:** Low, Normal or High (higher is selected first).
- **Target level:** `0` means unlimited; a positive value causes the skill to be skipped as soon as it reaches that level.
- **Exclude:** Do not select this skill automatically.

Turn on **Use my Study Planner** and then enable the original **Auto-learn** checkbox when it unlocks at age 20. Within the same priority, Auto-learn chooses the eligible skill with the lowest level. Locked, excluded and target-completed skills are not selected. If all available targets are complete, automatic skill training pauses until a target becomes available or the planner is disabled.

With the planner off, the original Auto-learn selection remains in effect. The existing Skills-table skip boxes still work. Manual skill training remains available when the planner or Auto-learn is off.

Planner settings remain through ordinary and evil rebirths. The planner does **not** award XP, money or time.

## Achievements

Open the **Achievements** tab to review 16 goals spanning jobs, skills, wealth, age, evil and rebirth counts.

- Achievements unlock automatically when you meet their thresholds.
- Bronze, Silver, Gold and Legendary milestones award **cosmetic points**, a completion label and an honorary title.
- Titles are calculated from points (Newcomer, Apprentice, Adventurer, Veteran, Legendary Hero).
- Earned achievements are kept when the character rebirths or loses money.
- Current and historical maximum task levels count, so players with advanced older saves can unlock relevant achievements retroactively.
- Age and skill milestones are recorded before rebirth resets, preventing accidental loss of a newly earned milestone.
- Achievements award **no** income, XP, lifespan, instant levels, game speed, currency or other gameplay bonuses.

## Saves and recovery

The save stays in browser `localStorage["gameDataSave"]`. New saves now use `saveVersion: 2`.

Version 0 (original) and version 1 (foundation) saves are migrated without resetting existing game data. The migration initializes `studyPlanner` and `achievements` for older saves, while preserving current level, max level, XP, job selection, money, evil, rebirth counts, automation purchases and existing extension fields.

Before migrating, the game writes a recovery copy to the corresponding **write-once** key:

- `pk-save-backup-v0` — original pre-versioned save.
- `pk-save-backup-v1` — save from the previous version.

Both are separately downloadable under **Settings > Save & backup**. Importing a future-version or damaged save is blocked by the migration safety checks.

## No offline progression

**No offline XP, coins, event rewards, aging or catch-up are added.** Both new systems operate solely during active play. The normal existing in-game tick advances time only while the game is running.

## Quality checks

Run `node --test tests/*.test.mjs`. CI also checks the syntax of every game script and the new module.

The core career data, leveling formulas, gameplay income, original age requirements and existing rebirth multipliers have not been changed.

Future releases may expand the number of achievements, but save IDs and earned records must remain stable.
