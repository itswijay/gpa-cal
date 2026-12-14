import { auth } from '../firebase/config'
import type { AdminNotification } from '../../domain/notifications/adminNotification'

/**
 * Notify administrators of actions (e.g. new curriculum suggestion, deletion request).
 * Sends only the alert details plus the user's Firebase login token; the server checks
 * the token and writes the message itself.
 * This function is fire-and-forget and safe: all errors are caught and swallowed,
 * ensuring failure never disrupts the user workflow.
 */
export async function notifyAdmin(notification: AdminNotification): Promise<void> {
  try {
    const idToken = await auth.currentUser?.getIdToken()
    if (!idToken) {
      console.warn('Admin notification skipped: no signed-in user.')
      return
    }

    const response = await fetch('/api/notify-admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(notification),
    })

    if (!response.ok) {
      console.warn(`Admin notification endpoint returned non-OK status: ${response.status}`)
    }
  } catch (error) {
    console.warn('Failed to send admin notification:', error)
  }
}
