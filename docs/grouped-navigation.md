# Game navigation — grouped interface

The old top navigation contained 12 separate, horizontally scrolling tabs. The current interface now shows four main categories, with only the relevant secondary tabs underneath.

| Main area | Tabs |
|---|---|
| **Character** | Jobs, Skills, Shop |
| **Assets** | Equipment, Businesses, Companions |
| **Adventures** | Contracts, Life Events |
| **Progress** | Automation, Amulet, Achievements, Settings |

When a main category is chosen, its first tab opens. Choosing a secondary tab opens the corresponding existing game panel. Direct game actions still work: rebirth returns to **Character → Jobs** and the pending-event sidebar notice opens **Adventures → Life Events** automatically.

All original feature panel IDs and game content remain present. No feature is deleted by this navigation change, except for the separately requested removal of **Study Planner**. Its former controls and training overrides no longer exist; the original Auto-learn and manual skill skip checkboxes work normally.

The layout uses a two-row hierarchy rather than one row of horizontally scrolling buttons. It wraps on small screens and groups the four primary sections into a two-column layout on narrow phones.

This change does not alter save data, character progression, the platinum/gold/silver/copper currency or offline behaviour.

Run `node --test tests/grouped-navigation.test.mjs` to verify all twelve remaining feature panels, rebirth navigation, Life Event alerts, CSS and game-state independence.
