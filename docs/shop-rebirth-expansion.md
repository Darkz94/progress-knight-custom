# Shop expansion and Rebirth Talents — Phase 7

## Navigation
The existing **Character → Shop** now has **four contextual categories** instead of any additional top-level tabs:

1. **Properties** — the original housing system and all its original costs/bonuses.
2. **Facilities** — three purchased facilities; at most **two operating** at once.
3. **Supplies** — the original miscellaneous items plus temporary consumables.
4. **Rebirth Unlocks** — two alternative residences and three specialist services.

The original Shop table, owned item behaviour and Guild Steward automation remain. The Steward **does not automatically buy** new optional facilities, premium homes or supplies.

Every cost is denominated in the original copper units and displayed using the existing **platinum (p), gold (g), silver (s), copper (c)** formatter. There is no conversion, alternate coin wallet or change to existing item prices.

## New Facilities

| Facility | Upfront cost | Daily upkeep | Benefit | Unlock |
|---|---:|---:|---|---|
| Training Yard | 5g | 40c | +7% military and Royal Vanguard job XP | Knight level 10 |
| Guild Ledger | 60g | 1s 50c | -5% business maintenance (not companion wages) | Merchant level 20 |
| Alchemy Laboratory | 3p | 5s 50c | +7% skill XP | Alchemist level 10 |

All facilities reset on either rebirth. They are bought once per life, can be deactivated and reactivated without repayment, and charge upkeep only when active. A maximum of **two** can operate simultaneously; a third purchased facility starts inactive. The Ledger makes sense when the business's existing upkeep is high enough to offset the additional Ledger fee; it is not meant to be profitable with only a small farm.

## Consumable Supplies

| Supply | Minimum cost | Duration | Effect |
|---|---:|---|---|
| Focus Tonic | 2g 50s | 90 active in-game days | +12% skill XP |
| Career Preparation Kit | 8g | 90 active in-game days | +12% job XP |

Actual purchase cost is **the greater of the listed minimum or 25 times current gross income/day** (job plus active business income), capped for numeric safety. This keeps the purchases meaningful for high-income characters.

Only one supply can be active. Starting a second supply before the first expires is not allowed. Expiry depends only on **in-game days advanced by active game ticks**, not real elapsed time; closing the browser never consumes duration or awards progress. Consumables reset on rebirth.

## Rebirth-exclusive Shop

| Item | Rebirth unlock | Upfront cost | Daily upkeep | Benefit |
|---|---|---:|---:|---|
| Royal Training Keep | 2 Normal | 8p | 2g 20s | Alternative residence; x10 happiness and +8% military XP |
| Arcane Sanctuary | 3 Normal | 22p | 26g | Alternative residence; x24 happiness and +8% magical XP |
| Ancestral Archive | 4 Normal | 15p | 1g 20s | +10% XP to one chosen skill |
| Dark Shrine | 1 Evil | 7p | 1g 80s | +6% Evil gain at next Evil Rebirth |
| Soulforge | 2 Evil | 20p | 5g | +8% military and magical XP |

Special residences replace classic **housing upkeep and happiness** while active; they never charge both housing costs at once. Selecting an original Shop property deactivates the special residence. Only one premium residence can be active.

The Archive, Shrine and Soulforge are specialist services: **only one may operate at a time**. Their upkeep and bonus cease when disabled. Facilities and specialist services are also automatically disabled (without deleting purchases) on bankruptcy.

All such items are purchased anew each life. Completing a rebirth unlocks **availability**, not permanent ownership of those Shop products.

## Permanent Normal Rebirth Talents

Normal Rebirths award **one Talent point each**. Normal Rebirth #3 and #5 each award **one additional bonus point** (in addition to their normal point). This is an upgrade-point allocation, *not* a new coin denomination or a replacement for Evil.

Points are earned only when the player actually chooses Normal Rebirth. Players with existing Normal Rebirth counts get **retroactive points** when an older save migrates. Points and purchased talent ranks survive both Normal and Evil Rebirths.

| Talent | Per rank | Maximum |
|---|---|---|
| Learned Instinct | +2% skill XP | Five ranks / +10% |
| Career Heritage | +2% job XP | Five ranks / +10% |
| Frugal Living | -2% all daily expenses | Five ranks / -10% |
| Starting Inheritance | Start each new life with 10s | Five ranks / 50s |

Talent improvements use existing XP and expenses calculations. Permanent bonuses are modest, additive within this extension and capped. The original max-level XP multiplier, Rebirth ages, Evil gain logic, skill requirements and game speed remain intact.

The **Progress → Amulet** screen now includes a Rebirth Preview describing what resets and persists, the current Talent balance, milestone rewards and purchase controls.

## Save safety and offline restriction

- Existing key **`gameDataSave`**, with a backward-compatible version increase **v5 → v6**.
- An original v5 save is copied to the separate **write-once `pk-save-backup-v5`** slot before any migrated autosave. Earlier recovery versions remain intact, and the advanced Settings dropdown discovers v5 automatically.
- Existing levels, XP, highest levels, Evil, currencies, housing, existing gear, current businesses and companions, historical inactive contract fields and active Life Events, achievements and automation are preserved.
- Old saves missing the new fields initialize safely. An existing count of Normal Rebirths receives the corresponding Talent points exactly once; no duplicate credit on reload.
- No offline passage of time, earnings, supply expiry, facility revenue, character aging or XP gain was introduced.
- On rebirth current-life Shop purchases, consumables and special housing reset. Purchased permanent talents, their points, and previously earned milestones stay.

## Quality checks

The regression suite covers prices, caps, unlock prerequisites, income-scaled consumables, active-day expiry, housing replacement, bankruptcy suspension, XP bonuses, service limits, milestone awards, talent limits, retroactive points, save upgrades and the original game systems.

Run `node --test tests/*.test.mjs`. Manual hands-on visual QA remains a separate check before describing gameplay balance as perfect.
