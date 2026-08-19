export const OUNCE_TO_GRAM = 31.1034768

export function pricePerGramFromOunce(ounce, exchangeRate = 1, currency = 'INR') {
  if (ounce == null) return null
  const raw = ounce / OUNCE_TO_GRAM
  return currency === 'INR' ? raw * exchangeRate : raw
}

export function computeCollateral(weightGrams, purityPercent, pricePerGram) {
  if (pricePerGram == null || weightGrams == null || purityPercent == null) return null
  return weightGrams * (purityPercent / 100) * pricePerGram
}

export function computeLoanable(collateralValue, ltv) {
  if (collateralValue == null || ltv == null) return null
  return collateralValue * ltv
}

export function loanStatus(loanable, metal = 'gold') {
  if (loanable == null) return { text: null, color: '#666' }
  if (metal === 'gold') {
    if (loanable >= 500000) return { text: 'High loanable amount — competitive rates likely', color: '#155724' }
    if (loanable >= 100000) return { text: 'Good loanable amount', color: '#155724' }
    if (loanable >= 25000) return { text: 'Moderate loanable amount', color: '#856404' }
    return { text: 'Low loanable amount — may not be accepted by some lenders', color: '#721c24' }
  }
  // silver & others
  if (loanable >= 100000) return { text: 'Good loanable amount', color: '#155724' }
  if (loanable >= 25000) return { text: 'Moderate loanable amount', color: '#856404' }
  return { text: 'Low loanable amount — may be restricted', color: '#721c24' }
}

export default {
  OUNCE_TO_GRAM,
  pricePerGramFromOunce,
  computeCollateral,
  computeLoanable,
  loanStatus,
}
