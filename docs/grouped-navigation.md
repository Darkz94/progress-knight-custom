# Game navigation — grouped interface

The old top navigation contained 12 separate, horizontally scrolling tabs. The current interface now shows three main categories, with only the relevant secondary tabs underneath.

| Main area | Tabs |
|---|---|
| **Character** | Jobs, Skills, Shop |
| **Assets** | Equipment, Businesses, Companions |
| **Progress** | Automation, Life Events, Amulet, Achievements, Settings |

When a main category is chosen, its first tab opens. Choosing a secondary tab opens the corresponding existing game panel. Direct game actions still work: rebirth returns to **Character → Jobs** and the pending-event sidebar notice opens **Progress → Life Events** automatically.

The retired **Quests & Contracts** interface and **Adventures** main group have been removed. Life Events stay available under Progress, while the earlier removal of **Study Planner** remains in effect. Its former controls and training overrides no longer exist; the original Auto-learn and manual skill skip checkboxes work normally.

The layout uses a two-row hierarchy rather than one row of horizontally scrolling buttons. It wraps on small screens and groups the three primary sections into a three-column layout on narrow phones.

This change does not alter save data, character progression, the platinum/gold/silver/copper currency or offline behaviour.

Run `node --test tests/grouped-navigation.test.mjs` to verify all eleven remaining feature panels, rebirth navigation, Life Event alerts, CSS and game-state independence.
