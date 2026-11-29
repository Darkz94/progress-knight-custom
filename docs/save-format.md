# Progress Knight Custom — save format and migration rules

**Save location:** Browser `localStorage["gameDataSave"]` (unchanged from the original game).  
**Current save schema version:** `saveVersion: 6`.  
**Legacy saves:** A missing `saveVersion` means original version 0. Versions 1, 2, 3, 4 and 5 are also supported.

## What is preserved

The migration retains valid coins, character age in game days, evil, previous rebirth counts, current job/skill/property/misc selection, individual task XP/level/maxLevel, completed requirements, existing purchased automation, legacy Study Planner preferences (retained for backward compatibility only; the interface and behaviour are removed), earned achievements, valid equipped/purchased gear, historical, inactive contract records retained only for backwards compatibility, pending event choices (including income-at-spawn snapshots), and valid businesses/companions with upgrades and experience, Shop facilities and supplies, rebirth-exclusive purchases, and permanent Talent points/ranks. New careers, tasks, items, equipment, historical contract fields, events, businesses, companions, Shop expansion and Talent fields and requirements are initialized from the current game definitions. Current requirement definitions always take precedence over old serialized DOM elements.

**No timestamp-based catch-up or offline advancement exists.** Closing the browser still stops in-game work and aging.

## Recovery

Before migrating a version 0 save, its exact JSON is copied to `localStorage["pk-save-backup-v0"]`. Version 1, 2, 3, 4 and 5 saves are copied to `localStorage["pk-save-backup-v1"]`, `localStorage["pk-save-backup-v2"]`, `localStorage["pk-save-backup-v3"]`, `localStorage["pk-save-backup-v4"]` and `localStorage["pk-save-backup-v5"]` respectively. Each recovery slot is write-once, so earlier backups remain intact. **Settings > Save & backup** now shows only two primary actions: **Download backup** and **Restore backup**. Expand **Advanced options: save codes & older backups** for manual code export/import and the single recovery-version selector. The selector automatically lists only recovery versions that exist in this browser, newest first, and works for newly introduced versions without additional buttons. It only downloads recovery copies; it never deletes or overwrites them.

If the browser cannot create that recovery copy, the original save stays untouched and autosaving is blocked. If a save is malformed, has damaged task/item records, or declares a future schema version, the original stays untouched and autosaving is blocked; the existing **Download backup** button exports the raw unmodified string to a text file.

Reset still deletes only `gameDataSave`, not other site data. As usual, make backups before resetting or importing another save.

## Adding new features safely

1. **Add** a new field with a safe default to the initial `gameData` definition or new defined entities to the existing entity bases.
2. If the format changes meaning or structure, bump `CURRENT_VERSION` in `js/save-migrations.js` and `saveVersion` in the initial `gameData`.
3. Extend `migrateSave()` to handle older values without removing player progress. Future-version saves must continue to be rejected rather than overwritten.
4. Never derive character advancement from real-world elapsed time.
5. Keep existing names stable where they are used as save identifiers (job, skill and item names).
6. Add tests for fresh saves, old saves, advanced saves, corrupted saves, rebirth, and export/import.
7. Run `node --test tests/*.test.mjs`, then verify the browser UI and Pages deployment.

The current code uses a standalone pure `js/save-migrations.js` module so migration logic can be tested without a running browser.

## Future work

The original Study Planner was retired; its old saved data is harmless and has no gameplay effect. Achievements continue working. See the [historical Study Planner and Achievements notes](study-planner-achievements.md). Equipment and careers were introduced in version 3; see [Equipment & More Careers](equipment-and-careers.md). Life Events were introduced in version 4 and expanded to 11 encounters; see [Life Events](life-events.md). Quests & Contracts are retired: any historical contract fields in older saves remain inert and are never processed or paid. Businesses and Companions use version 5; see [Businesses & Companions](businesses-companions.md). The expanded Shop and permanent Rebirth Talents use version 6; see [Shop & Rebirth Expansion](shop-rebirth-expansion.md). Future systems must follow the same backward-compatible process.
