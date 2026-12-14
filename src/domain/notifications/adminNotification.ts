import type { GpaMethod } from '../../data/types'
import { buildSuggestionNotificationMessage } from '../curriculum/buildSuggestionNotificationMessage.js'

/**
 * The only alerts the admin notification endpoint accepts. The server builds the
 * message text itself from these fields, so nobody can send free-form text
 * (spam or fake "admin" messages) through the app's Telegram bot.
 */
export type AdminNotification =
  | {
      type: 'suggestion'
      degreeName: string
      universityName: string
      facultyName: string
      isCurriculumChange: boolean
      gpaMethod?: GpaMethod
    }
  | {
      type: 'deletion'
      degreeName: string
      universityName: string
      reason: string
    }

export type ParseAdminNotificationResult =
  | { ok: true; notification: AdminNotification }
  | { ok: false; error: string }

const MAX_NAME_LENGTH = 200
const MAX_REASON_LENGTH = 1000
const GPA_METHODS: GpaMethod[] = ['normal', 'year-weighted']

// Optional text: missing becomes '', anything that is not a string is invalid
function readText(value: unknown, maxLength: number): string | null {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length <= maxLength ? text : null
}

/**
 * Checks an incoming request body and turns it into an AdminNotification.
 * Rejects anything that is not one of the known alert types, has no degree name,
 * or has text that is too long.
 */
export function parseAdminNotification(body: unknown): ParseAdminNotificationResult {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request body' }
  const input = body as Record<string, unknown>

  const degreeName = readText(input.degreeName, MAX_NAME_LENGTH)
  const universityName = readText(input.universityName, MAX_NAME_LENGTH)
  if (!degreeName) return { ok: false, error: 'Missing or invalid degreeName' }
  if (universityName === null) return { ok: false, error: 'Invalid universityName' }

  if (input.type === 'suggestion') {
    const facultyName = readText(input.facultyName, MAX_NAME_LENGTH)
    if (facultyName === null) return { ok: false, error: 'Invalid facultyName' }
    if (input.gpaMethod !== undefined && !GPA_METHODS.includes(input.gpaMethod as GpaMethod)) {
      return { ok: false, error: 'Invalid gpaMethod' }
    }
    return {
      ok: true,
      notification: {
        type: 'suggestion',
        degreeName,
        universityName,
        facultyName,
        isCurriculumChange: input.isCurriculumChange === true,
        ...(input.gpaMethod !== undefined ? { gpaMethod: input.gpaMethod as GpaMethod } : {}),
      },
    }
  }

  if (input.type === 'deletion') {
    const reason = readText(input.reason, MAX_REASON_LENGTH)
    if (reason === null) return { ok: false, error: 'Invalid reason' }
    return { ok: true, notification: { type: 'deletion', degreeName, universityName, reason } }
  }

  return { ok: false, error: 'Unknown notification type' }
}

/** Builds the plain-text Telegram message for an alert. */
export function buildAdminNotificationMessage(notification: AdminNotification): string {
  if (notification.type === 'deletion') {
    return `🗑️ Deletion requested for ${notification.degreeName} at ${notification.universityName}. Reason: ${notification.reason}.`
  }
  return buildSuggestionNotificationMessage(notification)
}
