import { describe, it, expect, vi, beforeEach } from 'vitest'

// In-memory stand-in for the parts of Firestore these functions use
const fs = vi.hoisted(() => {
  class FieldPath {
    segments: string[]
    constructor(...segments: string[]) {
      this.segments = segments
    }
  }
  const tx = { get: vi.fn(), set: vi.fn(), update: vi.fn() }
  return {
    FieldPath,
    tx,
    DELETE: { __delete: true },
    TIMESTAMP: { __timestamp: true },
    setDoc: vi.fn(),
    deleteDoc: vi.fn(),
  }
})

vi.mock('./config', () => ({ db: {} }))
vi.mock('../notifications/notifyAdmin', () => ({ notifyAdmin: vi.fn() }))
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  collection: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  setDoc: fs.setDoc,
  deleteDoc: fs.deleteDoc,
  serverTimestamp: () => fs.TIMESTAMP,
  deleteField: () => fs.DELETE,
  FieldPath: fs.FieldPath,
  runTransaction: (_db: unknown, fn: (tx: typeof fs.tx) => Promise<unknown>) => fn(fs.tx),
}))

import { approveCurriculumDeletion, approveCurriculumSuggestion } from './curriculumRepository'
import type { CurriculumSuggestion } from './curriculumRepository'

const semesters = (n: number) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [`Semester ${i + 1}`, { core: [], electiveCreditsRequired: 0 }])
  )

const suggestion = (extra: Partial<CurriculumSuggestion> = {}) =>
  ({
    id: 'sugg1',
    suggestedBy: 'user1',
    universityName: 'Test University',
    universityShort: 'tu',
    facultyName: 'Computing',
    degreeName: 'Data Science',
    semesters: semesters(7),
    status: 'pending',
    ...extra,
  }) as unknown as CurriculumSuggestion

const snap = (data: Record<string, unknown> | null) => ({
  exists: () => data !== null,
  data: () => data ?? undefined,
})

// Turns tx.update(ref, path1, value1, path2, value2, ...) into a readable map
function updatesFromCall(call: unknown[]): Record<string, unknown> {
  const [, ...pairs] = call
  const result: Record<string, unknown> = {}
  for (let i = 0; i < pairs.length; i += 2) {
    const key = pairs[i] instanceof fs.FieldPath ? (pairs[i] as { segments: string[] }).segments.join(' > ') : String(pairs[i])
    result[key] = pairs[i + 1]
  }
  return result
}

describe('approveCurriculumDeletion', () => {
  beforeEach(() => vi.clearAllMocks())

  it('really deletes the degree and its GPA settings from the public list', async () => {
    fs.tx.get.mockResolvedValue(
      snap({
        faculties: { Computing: { 'Data Science': semesters(8), 'Software Engineering': semesters(8) } },
        gpaConfigs: { Computing: { 'Data Science': { defaultMethod: 'normal' }, SE: { defaultMethod: 'normal' } } },
      })
    )

    await approveCurriculumDeletion(suggestion())

    expect(fs.tx.update).toHaveBeenCalledTimes(1)
    const updates = updatesFromCall(fs.tx.update.mock.calls[0])
    expect(updates['faculties > Computing > Data Science']).toBe(fs.DELETE)
    expect(updates['gpaConfigs > Computing > Data Science']).toBe(fs.DELETE)
    expect(updates['updatedAt']).toBe(fs.TIMESTAMP)
    // Never the merge write that could not remove anything
    expect(fs.setDoc).not.toHaveBeenCalledWith(
      expect.objectContaining({ path: 'globalCurricula/TU' }),
      expect.anything(),
      expect.anything()
    )
  })

  it('still clears the request and the user copy afterwards', async () => {
    fs.tx.get.mockResolvedValue(snap({ faculties: { Computing: { 'Data Science': semesters(8) } } }))

    await approveCurriculumDeletion(suggestion())

    expect(fs.deleteDoc).toHaveBeenCalledWith({ path: 'curriculaSuggestions/sugg1' })
    expect(fs.deleteDoc).toHaveBeenCalledWith({ path: 'users/user1/customDegree/default' })
  })

  it('does not touch the public list when the degree is not in it', async () => {
    fs.tx.get.mockResolvedValue(snap({ faculties: { Computing: { SE: semesters(8) } } }))

    await approveCurriculumDeletion(suggestion())

    expect(fs.tx.update).not.toHaveBeenCalled()
  })
})

describe('approveCurriculumSuggestion', () => {
  beforeEach(() => vi.clearAllMocks())

  it('replaces the whole degree, so removed semesters really disappear', async () => {
    fs.tx.get.mockResolvedValue(snap({ faculties: { Computing: { 'Data Science': semesters(8) } } }))

    await approveCurriculumSuggestion(suggestion({ gpaMethod: 'normal' }))

    expect(fs.tx.update).toHaveBeenCalledTimes(1)
    const updates = updatesFromCall(fs.tx.update.mock.calls[0])
    expect(Object.keys(updates['faculties > Computing > Data Science'] as object)).toHaveLength(7)
    expect(updates['gpaConfigs > Computing > Data Science']).toEqual({ defaultMethod: 'normal' })
    // The degree is replaced as one field; the rest of the document is left alone
    expect(updates).not.toHaveProperty('faculties')
  })

  it('creates the university document when it does not exist yet', async () => {
    fs.tx.get.mockResolvedValue(snap(null))

    await approveCurriculumSuggestion(suggestion())

    expect(fs.tx.update).not.toHaveBeenCalled()
    expect(fs.tx.set).toHaveBeenCalledWith(
      { path: 'globalCurricula/TU' },
      expect.objectContaining({
        name: 'Test University',
        shortName: 'TU',
        faculties: { Computing: { 'Data Science': suggestion().semesters } },
      })
    )
  })

  it('marks the suggestion and the user custom degree as approved', async () => {
    fs.tx.get.mockResolvedValue(snap({ faculties: {} }))

    await approveCurriculumSuggestion(suggestion())

    expect(fs.setDoc).toHaveBeenCalledWith(
      { path: 'curriculaSuggestions/sugg1' },
      { status: 'approved', updatedAt: fs.TIMESTAMP },
      { merge: true }
    )
    expect(fs.setDoc).toHaveBeenCalledWith(
      { path: 'users/user1/customDegree/default' },
      { suggestionStatus: 'approved', updatedAt: fs.TIMESTAMP },
      { merge: true }
    )
  })
})
