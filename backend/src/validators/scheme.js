import { ApiError } from '../utils/ApiError.js'
import { isPlainObject } from './helpers.js'

const CATEGORIES = ['central', 'state']
const DOMAINS = ['Energy', 'Agriculture', 'Pension', 'Health', 'Education', 'Housing', 'Welfare']

/** Query string filter for GET /schemes. Unknown filters are ignored, not trusted. */
export function validateEligibilityQuery(query) {
  if (!isPlainObject(query)) throw ApiError.badRequest('Invalid query parameters.')
  const out = {}
  if (typeof query.query === 'string') out.query = query.query.trim().slice(0, 120)
  if (typeof query.category === 'string' && CATEGORIES.includes(query.category)) out.category = query.category
  if (typeof query.domain === 'string' && DOMAINS.includes(query.domain)) out.domain = query.domain
  return out
}
