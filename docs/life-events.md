# Life Events — active-play encounters

The game now includes **11 Life Events**, all accessible under **Progress → Life Events**. The main **Adventures** menu and the **Quests & Contracts** feature have been retired.

## How events work

- A new encounter becomes eligible after approximately **270 active in-game days**. The event notification in the sidebar opens **Progress → Life Events** directly.
- Only one encounter can be pending; it remains waiting across browser reloads until the player explicitly chooses an option.
- Each encounter offers three approaches: a coin reward, optional paid training with a temporary XP boost, or a free decline.
- Income-related rewards and costs use a snapshot of **current daily gross income** (career income plus operating businesses) when the event appears. A later job change cannot reprice a waiting choice.
- XP bonuses are bounded (maximum 20%), do not stack and expire after a fixed number of **active in-game days**.
- Events never award anything, age the character, expire bonuses or spend money in the background or while the game is closed.

## Encounter catalogue

| Event | Unlock |
| --- | --- |
| Wandering Trader | Available initially |
| Village Festival | Available initially |
| Guild Request | Miner level 5 |
| Travelling Scholar | Concentration level 20 |
| Royal Courier | Knight level 5 |
| Arcane Curiosity | Mana control level 300 |
| Trading Caravan | Merchant level 5 |
| **Travelling Healer** | Concentration level 10 |
| **Harvest Fair** | Farmer level 10 |
| **Artisan Exhibition** | Master Craftsman level 5 |
| **Royal Tournament** | Royal Guard level 10 |

Life Events retain the original **platinum/gold/silver/copper** currency and income-scaled option labels.

## Rebirth and old saves

- Pending events and temporary event boosts reset at either rebirth, but lifetime counts of resolved encounters remain.
- Browser save key **`gameDataSave`** and schema version **6** remain unchanged.
- Historical `contracts` fields may remain in saves and in the backwards-compatibility migration code. They are never displayed, advanced, completed or paid. We do **not** delete old save data merely because the feature has been removed from the game.
- Existing pending events from earlier saves retain their original terms.
- All currently owned gear, businesses, companions, rebirth talents, achievements, and Shop items keep their existing behaviour.

The automated regression suite verifies all 11 event definitions, unlocks, pending choices, price snapshots, optional XP bonuses, no offline progress and the removal of Contract gameplay.
