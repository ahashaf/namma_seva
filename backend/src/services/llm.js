import { env } from '../config/env.js'

/**
 * Optional grounded language model. The model only rewrites an explanation from
 * the retrieved scheme records and the deterministic result. It must never add
 * schemes, conditions or approvals. When no key is configured this returns null
 * and the assistant uses its built-in grounded replies.
 */
export async function explainWithModel({ question, language, context, facts }) {
  if (!env.aiApiKey) return null

  const system = [
    'You are the Namma Seva assistant for Indian government schemes.',
    'Answer only from the SCHEME CONTEXT provided. If the context does not contain the answer, say that the verified information is not available and suggest checking the official source.',
    'Never invent a scheme, an eligibility condition, a benefit amount or an approval.',
    'Eligibility was calculated by a rules engine; repeat its result, never change it.',
    'Do not ask for or repeat Aadhaar numbers, OTP codes, passwords or full phone numbers.',
    `Reply in ${language === 'ta' ? 'Tamil' : language === 'tanglish' ? 'Tanglish (Tamil written in Latin letters)' : 'simple English'}.`,
    'Keep the answer under 120 words.',
  ].join(' ')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs)

  try {
    const response = await fetch(`${env.aiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: `CITIZEN FACTS: ${JSON.stringify({
              age: facts.age,
              gender: facts.gender,
              state: facts.state,
              district: facts.district,
              incomeRange: facts.incomeRange,
              occupation: facts.occupation,
              householdSize: facts.householdSize,
              circumstances: facts.circumstances,
              documents: facts.documents,
            })}\n\nSCHEME CONTEXT: ${JSON.stringify(context).slice(0, 6000)}\n\nQUESTION: ${question}`,
          },
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) return null
    const payload = await response.json()
    const text = payload?.choices?.[0]?.message?.content
    return typeof text === 'string' && text.trim() ? text.trim() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
