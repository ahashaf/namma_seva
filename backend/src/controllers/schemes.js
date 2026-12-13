import { getSchemeById, listSchemes } from '../services/catalogue.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'

/** GET /api/schemes — public catalogue, optionally filtered. */
export const list = asyncHandler(async (req, res) => {
  const query = String(req.query.query ?? '').trim().toLowerCase()
  const category = String(req.query.category ?? 'all')
  const domain = String(req.query.domain ?? 'all')

  const schemes = await listSchemes()
  const filtered = schemes.filter((scheme) => {
    const matchesQuery =
      !query ||
      scheme.name.toLowerCase().includes(query) ||
      scheme.nameTa.includes(query) ||
      scheme.summary.toLowerCase().includes(query) ||
      scheme.tags.some((tag) => tag.toLowerCase().includes(query))
    const matchesCategory = category === 'all' || scheme.category === category
    const matchesDomain = domain === 'all' || scheme.domain === domain
    return matchesQuery && matchesCategory && matchesDomain
  })

  res.json(ok('Schemes loaded.', filtered))
})

/** GET /api/schemes/:id — one catalogue entry. */
export const getOne = asyncHandler(async (req, res) => {
  const scheme = await getSchemeById(req.params.id)
  if (!scheme) throw ApiError.notFound('Scheme not found.')
  res.json(ok('Scheme loaded.', scheme))
})
