# Equipment & More Careers — release notes

## Equipment

The **Equipment** tab adds four exclusive slots: Weapon, Armour, Tool and Accessory. Each has three tiers of purchasable items (12 pieces in total). Gear costs **coins once** and does not replace the original rent-based Shop items, which continue to have daily expenses.

- **Weapon:** increases Military and Royal Vanguard job XP.
- **Armour:** modest bonus to all job XP.
- **Tool:** increases Common work and Guild Professions job XP.
- **Accessory:** modest bonus to all skill XP.
- Higher tiers are gated by the relevant job or skill level.
- After buying gear, players can equip/unequip it freely, switch to other owned items in the same slot and upgrade any owned item from +0 to +5.
- Upgrade prices start at 160% of the base price and double for each subsequent upgrade level.
- Equipment bonuses affect **only equipped, owned items**, and do not increase job income, game speed or character lifespan.
- Buying gear does not increase any daily expense or add recurring payouts.
- Equipment is purchased for **one life** and clears on both kinds of rebirth. Old tasks, levels and rebirth rewards remain unchanged.

## Careers

The original Common work, Military and Arcane Association paths remain unchanged, with all their existing requirements and multipliers.

Three new separate branches appear in **Jobs**:

| Branch | Progression |
| --- | --- |
| Guild Professions | Carpenter → Master Craftsman → Alchemist → Guild Merchant |
| Royal Vanguard | Royal Guard → Commander → Champion → Dragon Hunter |
| High Arcana | Enchanter → Sorcerer → Archmage → Grand Magister |

Each job has income and XP requirements appropriate to its progression, including original skills and existing careers. The final Royal Vanguard and High Arcana careers explicitly require a milestone in the original Legendary knight and Chairman paths respectively, so they cannot cheaply bypass the previous endgame.

The existing Career Advisor sees newly unlocked professions automatically, but cannot switch the player into a locked job. The original auto-promote behaviour within the original three branches is unchanged.

## Save compatibility

The save format is now **v3**. Existing v0, v1 and v2 saves continue to be supported through automatic migration, using the original `gameDataSave` storage key. Missing new career data is initialized without modifying already-earned levels, money, evil, XP, study preferences, achievements or paid assistants.

A write-once copy of an old v2 save is kept under `pk-save-backup-v2` **before** migration can autosave. Original v0 and v1 backup copies remain untouched; all three can be downloaded through Settings.

Old or malformed equipment IDs and upgrade levels are normalized safely, and future-version saves are rejected without overwriting the original. Equipment records are plain JSON and contain no serialized game methods.

## Testing

Run `node --test tests/*.test.mjs`. CI checks syntax and gameplay regression tests for the equipment economy, levels, slot restrictions, purchases and rebirth, new career definitions and gates, v0–v3 save compatibility and the absence of offline calculations.

There are **no offline earnings, XP, age progression or time-based catch-up**. Player progress only advances through the existing game update loop while the page is open.

## Future work

Quests, contracts and random life events can use the new career milestones and equipment system as prerequisites and rewards, but those mechanics are not included in this release.
