import { Timestamp } from 'firebase/firestore'

/**
 * Converts a stored date back into a real Firestore Timestamp.
 *
 * Semester entries pass through localStorage (JSON) while being edited, which turns a
 * Timestamp into a plain { seconds, nanoseconds } object. Writing that object to
 * Firestore would store a map instead of a date, so it is rebuilt here.
 * Returns undefined when the value is missing or cannot be read as a date.
 */
export function toFirestoreTimestamp(value: unknown): Timestamp | undefined {
  if (value instanceof Timestamp) return value

  if (value && typeof value === 'object') {
    const { seconds, nanoseconds } = value as { seconds?: unknown; nanoseconds?: unknown }
    if (typeof seconds === 'number' && typeof nanoseconds === 'number') {
      return new Timestamp(seconds, nanoseconds)
    }
  }

  return undefined
}
