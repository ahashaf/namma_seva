import {
  DEMO_CITIZEN_ID,
  createCollector,
  isObjectId,
  readClientRequestId,
  readText,
  requireBody,
} from './helpers.js'
import { validateCitizenRef } from './grievance.js'

/** POST /utilities/lpg/bookings */
export function validateLpgBooking(body) {
  requireBody(body)
  const c = createCollector()
  const input = {
    citizenId: validateCitizenRef(c, body.citizenId),
    clientRequestId: readClientRequestId(c, body),
  }
  c.throwIfInvalid()
  return input
}

/** POST /utilities/ration/issues */
export function validateRationIssue(body) {
  requireBody(body)
  const c = createCollector()
  const input = {
    citizenId: validateCitizenRef(c, body.citizenId),
    description: readText(c, body, 'description', { label: 'Issue description', min: 10, max: 1000 }),
    clientRequestId: readClientRequestId(c, body),
  }
  c.throwIfInvalid()
  return input
}

/** GET /utilities/requests?citizenId= */
export function validateServiceRequestQuery(query) {
  const c = createCollector()
  const id = typeof query.citizenId === 'string' ? query.citizenId : undefined
  if (!id || !(isObjectId(id) || id === DEMO_CITIZEN_ID)) {
    c.add('citizenId', 'citizenId is required and must be valid.')
  }
  c.throwIfInvalid()
  return { citizenId: id }
}
