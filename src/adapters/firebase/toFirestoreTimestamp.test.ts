import { describe, it, expect } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { toFirestoreTimestamp } from './toFirestoreTimestamp'

describe('toFirestoreTimestamp', () => {
  it('returns a real Timestamp unchanged', () => {
    const ts = new Timestamp(1700000000, 500)

    expect(toFirestoreTimestamp(ts)).toBe(ts)
  })

  it('rebuilds a Timestamp that went through JSON.stringify / JSON.parse', () => {
    const original = new Timestamp(1700000000, 500)
    const fromJson = JSON.parse(JSON.stringify(original))

    const result = toFirestoreTimestamp(fromJson)

    expect(result).toBeInstanceOf(Timestamp)
    expect(result?.isEqual(original)).toBe(true)
  })

  it('rebuilds a plain { seconds, nanoseconds } map already stored in Firestore', () => {
    const result = toFirestoreTimestamp({ seconds: 1700000000, nanoseconds: 0 })

    expect(result).toBeInstanceOf(Timestamp)
    expect(result?.seconds).toBe(1700000000)
  })

  it('returns undefined for missing or unusable values', () => {
    expect(toFirestoreTimestamp(undefined)).toBeUndefined()
    expect(toFirestoreTimestamp(null)).toBeUndefined()
    expect(toFirestoreTimestamp('2024-01-01')).toBeUndefined()
    expect(toFirestoreTimestamp({ seconds: 'x', nanoseconds: 0 })).toBeUndefined()
  })
})
