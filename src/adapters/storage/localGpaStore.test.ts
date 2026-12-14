import { describe, it, expect, beforeEach, vi } from 'vitest'
import { readLocalGpaData } from './localGpaStore'

function stubLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
}

describe('readLocalGpaData', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the saved guest semesters', () => {
    stubLocalStorage({
      gpaData: JSON.stringify([{ semester: 'Semester 1', gpa: 3.5, credits: 15 }]),
    })

    expect(readLocalGpaData()).toEqual([
      { semester: 'Semester 1', gpa: 3.5, credits: 15 },
    ])
  })

  it('returns an empty list when nothing is saved', () => {
    stubLocalStorage()

    expect(readLocalGpaData()).toEqual([])
  })

  it('returns an empty list instead of crashing when the saved data is corrupted', () => {
    stubLocalStorage({ gpaData: '{not valid json' })
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(readLocalGpaData()).toEqual([])
  })

  it('returns an empty list when the saved data is not a list', () => {
    stubLocalStorage({ gpaData: JSON.stringify({ semester: 'Semester 1' }) })

    expect(readLocalGpaData()).toEqual([])
  })
})
