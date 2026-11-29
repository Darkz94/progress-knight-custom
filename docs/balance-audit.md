# Progress Knight Custom — Career/Skill & Economic Balance Audit

**Audit basis:** Main game, tasks and unlock rules, Shop, XP multipliers, Equipment, Businesses, Companions, Contracts, Life Events, Achievements, save format and regression tests.

## Verified task dependencies

- **32 jobs** across Common work, Military, The Arcane Association, Guild Professions, Royal Vanguard and High Arcana.
- **17 skills** across Fundamentals, Combat, Magic and Dark magic.
- All named career skill prerequisites exist in the actual `skillBaseData` and are listed in `skillCategories`.
- Each task (every job and every skill) has a requirement definition; all prerequisite names resolve to a real job or skill.
- No cyclical dependency chains or unreferenced skill definitions were found.
- Every equipment, business, companion, contract and event prerequisite points to an existing job or skill.

### Main skill thresholds for career progression

| Skill | Highest direct career requirement | Example career |
| --- | ---: | --- |
| Concentration | 200 | Student |
| Meditation | 200 | Student |
| Strength | 500 | Champion |
| Battle tactics | 1,100 | Dragon Hunter |
| Mana control | 2,100 | Grand Magister |
| Bargaining | 150 | Guild Merchant |
| Productivity | 50 | Master Craftsman |

**Mana control exists** in Skills → Magic, but is locked until both Concentration and Meditation reach level 200. **Battle tactics** exists in Skills → Combat, unlocked after Concentration level 20. **Strength** exists in Skills → Combat immediately.

A permanent **Career skill requirements** guide now appears in the **Skills** tab. It reads the real rules, allows selection of any career, displays current skill and job-level prerequisites, shows why required skills are locked, and can switch to training an unlocked skill manually. Manual selection turns Auto-learn OFF so it does not immediately override the choice. The removed Study Planner is **not reintroduced**.

## Business economics — corrected

The previous upgrade price formula was `round(initial cost × 3.5 × 2.3^(level−1))`. The incremental net income from the **final upgrade** required roughly 45–62 **in-game years** to repay its cost, far beyond a reasonable investment horizon for a typical life.

The new formula for an upgrade from current level `L` to `L+1` is:

```
round(original purchase cost × 1.5 × 1.5^(L - 1))
```

The businesses' original purchase costs, initial daily income, daily maintenance and level-based production remain unchanged.

| Business | Original final-upgrade payoff | Revised final-upgrade payoff |
| --- | ---: | ---: |
| Farm Estate | 45.3 years | 8.3 years |
| Mining Operation | 57.3 years | 10.4 years |
| Artisan Workshop | 56.4 years | 10.3 years |
| Trading Tavern | 50.7 years | 9.2 years |
| Trading Company | 62.1 years | 11.3 years |

These are approximate simple payback periods based on **additional net income per active in-game day**, without speed boosts, discounts, taxes or opportunity cost. They are not real-world years and there are no offline earnings.

Existing purchased business levels stay as they are. Future upgrades use the new, more affordable prices. **Past purchases are not refunded or changed.**

## Companion wages — corrected

Some companions previously cost more per day than the career income available at their unlock milestones. This could make a recruitment actively counterproductive even when the player could afford the initial purchase.

| Companion | Previous wage/day | New wage/day |
| --- | --- | --- |
| Scholar | 45c | 15c |
| Master Artisan | 40s | 7s |
| Royal Advisor | 2g 50s | 80s |

Other recruits' wages remain the same. Recruitment costs, XP boosts, paid-training prices, rank limits, level gates and on-leave controls are unchanged. Active companions automatically use the corrected wage rates without any save conversion.

## Other mechanics reviewed

- **Career paths:** Existing job identities, salary formulas and skill/job-level gates are preserved; new high-end branches remain tied to original endgame milestones.
- **Skills:** All have defined categories and unlocks. Auto-learn remains the original lowest-current-level logic, not the retired Study Planner.
- **Equipment:** All 12 pieces have valid unlocks, one item per slot, capped upgrades and limited XP multipliers.
- **Contracts:** 13 objectives and skill-level-scaled terms, frozen at acceptance. Prior active contracts retain original terms.
- **Life Events:** Seven encounters with rewards/costs based on gross income when spawned; existing pending encounters retain old terms. XP bonuses are temporary and nonstacking.
- **Businesses & Companions:** Business income is kept separate from job earnings for job-only contracts. Daily maintenance and wages are charged through the existing expense system; bankruptcy suspends operations without deleting assets.
- **Rebirth and saves:** No change to rebirth decisions, skill max levels, existing progress, the save-version-5 schema or older recovery copies.
- **Currency:** The same stored copper-unit values and original **platinum, gold, silver and copper** formatter are used throughout.
- **Offline progression:** None added. Business revenue, companion experience, quests and life events advance only during active play.

## Areas requiring live player feedback

The original endgame includes extremely ambitious milestones such as **Chairman level 1,000** to unlock Super immortality. That is a deliberate late-game challenge in the original progression; changing it without measured long-run play data risks upsetting rebirth balance. It has been left unchanged.

The highest Mana control, Battle tactics and career-level thresholds are also intended to be long-term goals across rebirths. Formula and prerequisite checks cannot alone establish ideal pacing for every play style. A real browser playthrough across early, mid and late-game saves remains necessary before calling the entire game perfectly balanced.

## Testing

Automated tests now verify all 32 career and 17 skill references, every career's prerequisite graph, no cycles or missing definitions, cross-system unlock names, investment payback bounds, companion wages, manual training, existing currency, save compatibility and the absence of offline progress.

Run:

```sh
node --test tests/*.test.mjs
```

The game still uses its original browser save key `gameDataSave` and **saveVersion 5**; there are no migration changes for this balance update.
