import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { authSecret, safeEqual } from './token.js'

/** Sends an OTP over SMS when a provider is configured. Never pretends to send. */
export async function sendOtpSms(phone, code) {
  const message = `${code} is your Namma Seva verification code. It expires in 5 minutes. Do not share it.`

  if (env.smsProvider === 'msg91' && env.msg91AuthKey) {
    try {
      const response = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authkey: env.msg91AuthKey },
        body: JSON.stringify({
          template_id: env.msg91TemplateId,
          sender: env.msg91SenderId,
          short_url: '0',
          recipients: [{ mobiles: `91${phone}`, otp: code, message }],
        }),
      })
      if (response.ok) return { delivered: true, channel: 'sms' }
      console.warn(`[otp] MSG91 rejected the request (${response.status}).`)
    } catch (error) {
      console.warn(`[otp] MSG91 request failed: ${error.message}`)
    }
    return { delivered: false, channel: 'msg91' }
  }

  if (env.smsProvider === 'twilio' && env.twilioAccountSid && env.twilioAuthToken) {
    try {
      const body = new URLSearchParams({
        To: `+91${phone}`,
        From: env.twilioFromNumber,
        Body: message,
      })
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
        },
      )
      if (response.ok) return { delivered: true, channel: 'sms' }
      console.warn(`[otp] Twilio rejected the request (${response.status}).`)
    } catch (error) {
      console.warn(`[otp] Twilio request failed: ${error.message}`)
    }
    return { delivered: false, channel: 'twilio' }
  }

  console.warn('[otp] No SMS provider is configured. Set SMS_PROVIDER to send a real code.')
  return { delivered: false, channel: 'not-configured' }
}

/** Short-lived proof that a mobile number was verified, used by registration. */
const VERIFICATION_TTL_MS = 15 * 60_000

function sign(value) {
  return createHmac('sha256', authSecret()).update(value).digest('base64url')
}

export function createPhoneVerificationToken(phone) {
  const payload = Buffer.from(
    JSON.stringify({ phone, exp: Date.now() + VERIFICATION_TTL_MS }),
    'utf8',
  ).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyPhoneVerificationToken(token, phone) {
  if (typeof token !== 'string' || !token.includes('.')) return false
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return false
  const expected = sign(payload)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return parsed.phone === phone && Number(parsed.exp) > Date.now()
  } catch {
    return false
  }
}

export { randomInt, safeEqual }
