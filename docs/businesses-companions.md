# Properties, Businesses & Companions — Phase 6

## Existing currency (unchanged)

Every investment, recurring cost and training price is stored in the original game's **base copper units** and displayed through the existing `formatCurrency()` function:

| Display | Underlying units |
| --- | ---: |
| 1c | 1 |
| 1s | 100 |
| 1g | 10,000 |
| 1p | 1,000,000 |

No new currencies, exchange fees, conversion rules, or rescaling of existing saves were introduced.

## Businesses

The **Businesses** tab is separate from the game's existing **Shop → Properties** (housing and happiness). Players may buy each of five ventures once per life:

| Venture | Initial investment | Income/day | Maintenance/day | Unlock |
| --- | --- | --- | --- | --- |
| Farm Estate | 2g 50s | 55c | 25c | Farmer level 10 |
| Mining Operation | 17g 50s | 3s | 1s 40c | Miner level 20 |
| Artisan Workshop | 90g | 16s | 7s 80c | Blacksmith level 20 |
| Trading Tavern | 7p 50g | 1g 50s | 75s | Merchant level 30 |
| Trading Company | 60p | 10g | 5g 20s | Guild Merchant level 25 |

The income and maintenance shown above are **per in-game day**, not per real-world day. In-game currency is earned only in the normal active game tick.

Each venture has four levels, including the initial purchase. The next upgrade costs `round(initial investment × 1.5 × 1.5^(current level - 1))`. Upgrades increase gross revenue and maintenance. The player can pause a business at no cost, suspending **both income and upkeep**; they can resume later.

Business income is shown in the existing sidebar Income/day and Net/day totals, alongside normal job income. It is kept separate from job income for contract objectives that require coins earned specifically from jobs.

There is no compound interest, offline payout or real-world timestamp-based earnings.

## Companions

The **Companions** tab offers six recruits:

| Companion | Recruit | Wage/day | Main bonus | Unlock |
| --- | --- | --- | --- | --- |
| Squire | 3g 50s | 15c | +4% job XP | Footman level 5 |
| Scholar | 9g | 15c | +5% skill XP | Concentration level 50 |
| Mercenary | 25g | 1s 50c | +7% military XP | Knight level 10 |
| Apprentice Mage | 1p | 8s | +8% magic XP | Apprentice mage level 20 |
| Master Artisan | 8p | 7s | +12% common/guild XP | Master Craftsman level 25 |
| Royal Advisor | 65p | 80s | +16% job XP | Commander level 30 |

Each companion may be recruited once per life, with **five paid training ranks**. The next rank costs `round(recruitment cost × 1.4 × 2.2^(current rank - 1))`. Training adds **1.5 percentage points** of XP bonus per rank.

Companions also gain one experience day per **active in-game day** while working, with a small additional bonus of **0.5 percentage points per 200 experience days**, capped at **2 percentage points**. They do not level up through experience alone; paid training is still required.

Companions can be placed on leave: this disables their bonuses **and** ongoing wages. Their earned training/experience is preserved until the next rebirth.

Companion bonuses only affect qualifying task XP and do not modify job income, lifespan, or passage of time.

## Insolvency and rebirth

If a character goes bankrupt, the original game's housing downgrade still applies, and all businesses/companions are temporarily **paused/on leave** to prevent unending costs. Owned businesses and trained companions are *not* deleted by bankruptcy. Players can resume operations after recovering.

Both normal and evil rebirth remove purchased businesses and companion rosters, as with other current-life purchases. **Lifetime business revenue and total lifetime recruits** remain for statistics. Existing achievements, career max levels and evil/rebirth effects remain under their previous rules.

## Save compatibility

Save version increases from **v4 to v5**, while retaining browser key `gameDataSave`. Old v0–v4 files migrate safely with empty business and companion fields; legitimate v5 assets, training levels, experience and lifetime statistics are preserved. Unknown IDs and invalid ranks are dropped on load.

Original v4 saves are automatically backed up **before autosave**, in the separate write-once `pk-save-backup-v4` slot. Previous v0–v3 backups remain intact. Download older versions using the **Advanced options** recovery picker in **Settings → Save & backup**.

## Tests and future development

The regression suite verifies investments, upgrade pricing, expenses, business income separation, companion training and XP, bankruptcy, both rebirth paths, old saves, currency display and the no-offline rule.

Next planned roadmap stages are **Skill Specializations**, **Battles & Bosses**, and then **Permanent Rebirth Upgrades**, in separate releases after evaluating the latest game's balance.
