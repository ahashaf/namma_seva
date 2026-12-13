import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'

/**
 * Exercises the full inference path against a local stub that follows the
 * external contract. No real endpoint, no MongoDB, no network access.
 */

test('assistant reads output_text, checks scheme ids and sends no personal identity data', async () => {
  let received = null

  const stub = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      received = { headers: req.headers, body: JSON.parse(raw) }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          output_text: [
            '```json',
            JSON.stringify({
              reply: '**PM Ujjwala** looks closest to your profile.',
              language: 'en',
              intent: 'eligibility',
              rankedSchemeIds: ['pm-ujjwala', 'invented-scheme'],
              explanations: { 'pm-ujjwala': 'You meet the age and income checks.' },
              suggestions: ['Which documents are missing?'],
            }),
            '```',
          ].join('\n'),
        }),
      )
    })
  })

  await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
  const { port } = stub.address()

  process.env.ADAPTION_INFERENCE_URL = `http://127.0.0.1:${port}/infer`
  process.env.AI_ENABLED = 'true'
  process.env.AI_TIMEOUT_MS = '3000'

  try {
    const { askAssistant } = await import('../src/services/assistant.js')
    const answer = await askAssistant({
      citizen: {
        name: 'Kavitha Raman',
        phone: '9000000001',
        email: 'citizen@nammaseva.in',
        age: 34,
        gender: 'female',
        state: 'Tamil Nadu',
        district: 'Madurai',
        language: 'ta',
        household: {
          incomeRange: '1l-2l',
          occupation: 'homemaker',
          householdSize: 4,
          circumstances: ['no-lpg-connection'],
        },
        documents: ['aadhaar', 'ration-card', 'bank-passbook'],
      },
      message: 'My Aadhaar is 1234 5678 9012. Which schemes can I apply for?',
      language: 'en',
      documentTypes: ['aadhaar', 'ration-card', 'bank-passbook'],
      grievances: [],
    })

    assert.equal(answer.source, 'live-ai')
    assert.match(answer.reply, /PM Ujjwala/)
    assert.ok(answer.cards.length >= 1)
    assert.ok(answer.cards.every((card) => card.id !== 'card-invented-scheme'))
    assert.ok(answer.cards.some((card) => card.id === 'card-pm-ujjwala'))

    // The request matches the external contract.
    assert.equal(received.headers['content-type'], 'application/json')
    assert.equal(typeof received.body.input, 'string')
    assert.equal(typeof received.body.instructions, 'string')
    assert.match(received.body.instructions, /same language and script/)

    // No account identities or Aadhaar digits leave the server.
    const sent = JSON.stringify(received.body)
    assert.ok(!sent.includes('Kavitha Raman'))
    assert.ok(!sent.includes('9000000001'))
    assert.ok(!sent.includes('citizen@nammaseva.in'))
    assert.ok(!sent.includes('1234 5678 9012'))
    assert.ok(!sent.includes('123456789012'))
  } finally {
    await new Promise((resolve) => stub.close(resolve))
  }
})
