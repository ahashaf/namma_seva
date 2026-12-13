import type { IncomeRange } from '../types'

/** Maps an exact annual income to the band used by scheme eligibility. */
export function incomeRangeFromAnnual(amount?: number): IncomeRange | '' {
  if (amount === undefined || !Number.isFinite(amount) || amount < 0) return ''
  if (amount < 100000) return 'below-1l'
  if (amount < 200000) return '1l-2l'
  if (amount < 300000) return '2l-3l'
  if (amount < 500000) return '3l-5l'
  return 'above-5l'
}
