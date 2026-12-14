import type { VercelRequest, VercelResponse } from '@vercel/node'
// The .js extension is required: this package is an ES module, and Node needs
// full file names for relative imports at runtime (TypeScript maps it to .ts).
import {
  parseAdminNotification,
  buildAdminNotificationMessage,
} from '../src/domain/notifications/adminNotification.js'

/**
 * Checks a Firebase login token with Firebase's sign-in service. Uses the public
 * web API key, so no extra secret is needed. Returns true for a valid, current token.
 */
async function isSignedInUser(idToken: string, apiKey: string): Promise<boolean> {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  )
  if (!response.ok) return false
  const data = (await response.json()) as { users?: unknown[] }
  return Array.isArray(data.users) && data.users.length > 0
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  // The site's build already has VITE_FIREBASE_API_KEY; FIREBASE_API_KEY can override it
  const firebaseApiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY

  if (!token || !chatId) {
    console.warn('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing in environment variables.')
    return res.status(200).json({ success: false, info: 'Notification credentials not configured.' })
  }

  if (!firebaseApiKey) {
    console.error('FIREBASE_API_KEY / VITE_FIREBASE_API_KEY is missing: cannot check the login token.')
    return res.status(500).json({ error: 'Server is not configured' })
  }

  // 1. Only signed-in users of the app may send alerts
  const authHeader = req.headers.authorization
  const idToken = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!idToken) {
    return res.status(401).json({ error: 'Sign-in required' })
  }

  try {
    if (!(await isSignedInUser(idToken, firebaseApiKey))) {
      return res.status(401).json({ error: 'Invalid or expired sign-in' })
    }
  } catch (error) {
    console.error('Failed to verify sign-in token:', error)
    return res.status(500).json({ error: 'Could not verify sign-in' })
  }

  // 2. Only known alert types; the server writes the message text itself
  const parsed = parseAdminNotification(req.body)
  // 'error' in parsed (rather than !parsed.ok) also narrows the type when this
  // file is compiled without strict mode, as the root tsconfig does
  if ('error' in parsed) {
    return res.status(400).json({ error: parsed.error })
  }
  const message = buildAdminNotificationMessage(parsed.notification)

  // 3. Send as plain text: no HTML parsing, so characters like & < > are safe
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        disable_web_page_preview: true,
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error(`Telegram API error: ${response.status} - ${errText}`)
      return res.status(500).json({ error: `Telegram request failed with status ${response.status}` })
    }

    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('Failed to send Telegram notification:', error)
    return res.status(500).json({ success: false, error: 'Internal Server Error' })
  }
}
