import { describe, it, expect } from 'vitest'
import { pricePerGramFromOunce, computeCollateral, computeLoanable, loanStatus, OUNCE_TO_GRAM } from './loanCalculator'

describe('loanCalculator utils', () => {
  it('computes price per gram from ounce (USD/no exchange)', () => {
    const ounce = OUNCE_TO_GRAM // one ounce -> should be 1 gram-equivalent numerator
    const price = pricePerGramFromOunce(ounce, 1, 'USD')
    expect(price).toBeCloseTo(1, 6)
  })

  it('applies exchange rate for INR', () => {
    const ounce = OUNCE_TO_GRAM
    const rate = 80
    const price = pricePerGramFromOunce(ounce, rate, 'INR')
    expect(price).toBeCloseTo(80, 6)
  })

  it('computes collateral and loanable correctly', () => {
    const pricePerGram = 5000
    const collateral = computeCollateral(10, 100, pricePerGram)
    expect(collateral).toBe(50000)
    const loanable = computeLoanable(collateral, 0.75)
    expect(loanable).toBe(37500)
  })

  it('returns expected loan status tiers for gold', () => {
    expect(loanStatus(600000, 'gold').text).toMatch(/High/)
    expect(loanStatus(150000, 'gold').text).toMatch(/Good/)
    expect(loanStatus(30000, 'gold').text).toMatch(/Moderate/)
    expect(loanStatus(10000, 'gold').text).toMatch(/Low/)
  })

  it('returns expected loan status tiers for silver', () => {
    expect(loanStatus(150000, 'silver').text).toMatch(/Good/)
    expect(loanStatus(30000, 'silver').text).toMatch(/Moderate/)
    expect(loanStatus(5000, 'silver').text).toMatch(/Low/)
  })
})
