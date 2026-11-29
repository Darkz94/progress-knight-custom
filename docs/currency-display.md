# Progress Knight Custom — currency display conventions

This is a **presentation-only** change. The game continues to store all money in the existing numeric `gameData.coins` field and keeps the original conversion, economy, and save format unchanged.

## Original denominations

- **1 copper (1c)** = 1 stored coin unit
- **1 silver (1s)** = 100 copper
- **1 gold (1g)** = 100 silver = 10,000 copper
- **1 platinum (1p)** = 100 gold = 1,000,000 copper

Examples: 90,715 numeric units display as **9g 7s 15c**. The 25,000-unit Guild Steward purchase displays as **2g 50s**; the 75,000-unit Career Advisor purchase displays as **7g 50s**.

## UI rules for new features

- **Keep `formatCoins(value, element)`** for the original coloured four-span display. The existing sidebar, income, expense, original Shop and requirement values are not changed.
- **Use `formatCurrency(value)`** when a new tab needs a compact text price or reward (e.g. equipment costs and Life Event payouts). It calls the **original `formatCoins` conversion** internally.
- **Use `formatCurrencyText(description)`** for existing authored strings containing amounts like `"Earn 2,500 coins"`. It replaces only their numeric money phrases with denominations and leaves story text and numerical rules unchanged.
- **Display "funds" or "currency"** in generic prose rather than treating `coins` as a separate denomination.
- **Do not multiply, divide, convert, round or rescale stored money** during transactions or migration. Pricing and payouts remain based on the original raw numeric game values.
- **Do not change the existing save-version number** for formatting-only updates.
- Keep **no offline XP, earnings, or aging**.

## Testing

`node --test tests/currency-display.test.mjs` checks denominations, original-format matching, automation prices, embedded Life Event labels, equipment costs and unchanged currency save rules. Run the full `node --test tests/*.test.mjs` before publishing.

This convention also applies to any future Businesses, Companions, Skill Specializations and Permanent Rebirth Upgrade purchase screens.
