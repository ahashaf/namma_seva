import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'

/**
 * Assistant behaviour against a stub inference endpoint: vague welfare
 * questions reach the model, domain shortlists stay domain-only, and every
 * fallback writes its exact reason to the server log.
 */

let mode = 'ok'
let lastBody = null
let lastInstructions = ''

const stub = createServer((req, res) => {
  let raw = ''
  req.on('data', (chunk) => {
    raw += chunk
  })
  req.on('end', () => {
    if (mode === 'network') {
      // Kill the socket so the client sees a connection failure, not a timeout.
      res.destroy()
      return
    }

    const parsed = JSON.parse(raw)
    lastBody = JSON.parse(parsed.input)
    lastInstructions = parsed.instructions

    if (mode === 'slow') {
      setTimeout(() => {
        try {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ output_text: '{"reply":"late answer","language":"en"}' }))
        } catch {
          // The client already timed out.
        }
      }, 700)
      return
    }

    const outputText =
      mode === 'invalid-json'
        ? 'Sorry, this is not JSON.'
        : mode === 'missing-reply'
          ? '{"language":"en","rankedSchemeIds":[]}'
          : mode === 'tamil-mismatch'
            ? '{"reply":"Here are some schemes.","language":"ta"}'
            : JSON.stringify({
                reply: 'Here is a matching scheme from your profile.',
                language: 'en',
                intent: 'eligibility',
                rankedSchemeIds: ['pm-ujjwala', 'pm-kisan'],
                explanations: { 'pm-ujjwala': 'Your profile meets the income check.' },
                suggestions: ['Which documents are missing?'],
              })

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ output_text: outputText }))
  })
})

await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const { port } = stub.address()

process.env.ADAPTION_INFERENCE_URL = `http://127.0.0.1:${port}/infer`
process.env.AI_ENABLED = 'true'
process.env.AI_TIMEOUT_MS = '300'

const { askAssistant } = await import('../src/services/assistant.js')

const HOMEMAKER = {
  _id: 'test-homemaker',
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'en',
  household: {
    incomeRange: '1l-2l',
    occupation: 'homemaker',
    householdSize: 4,
    circumstances: ['no-lpg-connection'],
  },
  documents: ['aadhaar', 'ration-card', 'bank-passbook'],
}

function captureWarnings() {
  const lines = []
  const original = console.warn
  console.warn = (...args) => lines.push(args.join(' '))
  return {
    lines,
    restore: () => {
      console.warn = original
    },
  }
}

async function run(message, citizen = HOMEMAKER, language = 'en') {
  const warnings = captureWarnings()
  try {
    const answer = await askAssistant({ citizen, message, language })
    return { answer, warnings: warnings.lines }
  } finally {
    warnings.restore()
  }
}

test('a vague welfare question still reaches the model when AI is configured', async () => {
  mode = 'ok'
  const { answer, warnings } = await run('What benefits can I get?')

  assert.equal(answer.source, 'live-ai')
  assert.equal(warnings.length, 0)
  assert.ok(Array.isArray(lastBody.schemes))
  assert.deepEqual(lastBody.detectedDomains, [])
  assert.match(lastInstructions, /detectedDomains/)
})

test('a farming question sends farming schemes only to the model', async () => {
  mode = 'ok'
  const { answer } = await run('I am a farmer, what subsidies do I get?')

  assert.equal(answer.source, 'live-ai')
  assert.deepEqual(lastBody.detectedDomains, ['Agriculture'])
  assert.equal(lastBody.schemes.length, 1)
  assert.equal(lastBody.schemes[0].domain, 'Agriculture')
  // The model named pm-kisan, which is not in this shortlist, so it is dropped.
  assert.deepEqual(
    [...new Set(answer.cards.map((card) => card.id))],
    ['card-pm-kisan'],
  )
})

test('a domain with no catalogue scheme logs empty-shortlist and does not call the model', async () => {
  mode = 'ok'
  lastBody = null
  const { answer, warnings } = await run('I need a job. Is there any employment support?')

  assert.equal(answer.source, 'rule-based')
  assert.equal(answer.cards.length, 0)
  assert.match(answer.reply, /no employment schemes/i)
  assert.ok(warnings.some((line) => line.includes('fallback reason=empty-shortlist')))
  assert.equal(lastBody, null)
})

test('invalid model JSON logs invalid-json and falls back', async () => {
  mode = 'invalid-json'
  const { answer, warnings } = await run('Which schemes can I apply for?')

  assert.equal(answer.source, 'rule-based')
  assert.ok(warnings.some((line) => line.includes('fallback reason=invalid-json')))
})

test('a model reply without text logs missing-reply and falls back', async () => {
  mode = 'missing-reply'
  const { answer, warnings } = await run('Which schemes can I apply for?')

  assert.equal(answer.source, 'rule-based')
  assert.ok(warnings.some((line) => line.includes('fallback reason=missing-reply')))
})

test('a slow model logs timeout and falls back', async () => {
  mode = 'slow'
  const { answer, warnings } = await run('Which schemes can I apply for?')

  assert.equal(answer.source, 'rule-based')
  assert.ok(warnings.some((line) => line.includes('fallback reason=timeout')))
})

test('an unreachable model logs network and falls back', async () => {
  mode = 'network'
  const { answer, warnings } = await run('Which schemes can I apply for?')

  assert.equal(answer.source, 'rule-based')
  assert.ok(
    warnings.some((line) => line.includes('fallback reason=network')),
    warnings.join(' | '),
  )
})

test('an English reply to a Tamil question logs language-mismatch and falls back', async () => {
  mode = 'tamil-mismatch'
  const { answer, warnings } = await run('நான் விவசாயி, எனக்கு என்ன மானியம் கிடைக்கும்?')

  assert.equal(answer.source, 'rule-based')
  assert.equal(answer.language, 'ta')
  assert.match(answer.reply, /[\u0B80-\u0BFF]/)
  assert.ok(warnings.some((line) => line.includes('fallback reason=language-mismatch')))
})

test('the stub server closes', async () => {
  await new Promise((resolve) => stub.close(resolve))
})
