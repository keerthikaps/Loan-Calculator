# Loan Calculator Utilities

This document describes the utilities added to `src/utils/loanCalculator.js` and how to run unit tests.

Utilities

- `pricePerGramFromOunce(ounce, exchangeRate = 1, currency = 'INR')`
  - Converts a price quoted per troy ounce into a per-gram price.
  - If `currency` is `'INR'`, multiplies the per-gram value by `exchangeRate`.
  - Returns `null` when `ounce` is `null`.

- `computeCollateral(weightGrams, purityPercent, pricePerGram)`
  - Computes the collateral value for a given weight (in grams), purity (percentage), and per-gram price.
  - Returns `null` if any input is `null`.

- `computeLoanable(collateralValue, ltv)`
  - Computes the loanable amount given the collateral value and the loan-to-value ratio (0-1).
  - Returns `null` if inputs are `null`.

- `loanStatus(loanable, metal = 'gold')`
  - Returns an object `{ text, color }` describing a human-friendly status message and color hint for the loanable amount.
  - Uses conservative thresholds:
    - Gold: >= 500,000 (High), >= 100,000 (Good), >= 25,000 (Moderate), else Low
    - Silver: >= 100,000 (Good), >= 25,000 (Moderate), else Low

Running Tests

Install dependencies and run Vitest:

```bash
npm install
npm run test
```

Notes

- The UI in `src/components/molecules/MetalChart.jsx` has been refactored to import these utilities for consistent calculations and to make the logic testable.
- If you want different thresholds or messaging, update `loanStatus` in `src/utils/loanCalculator.js` and adjust tests accordingly.
