import { describe, it, expect } from 'vitest'
import type { GPAEntry } from '../../data/types'
import { planLocalDataImport, selectEntriesToImport } from './planLocalDataImport'

const entry = (semester: string, gpa: number, extra: Partial<GPAEntry> = {}): GPAEntry => ({
  semester,
  gpa,
  credits: 15,
  grades: { CS101: 'A' },
  faculty: 'Computing',
  degree: 'Software Engineering',
  isDraft: false,
  ...extra,
})

describe('planLocalDataImport', () => {
  it('imports everything when the account has no semesters yet', () => {
    const local = [entry('Semester 1', 3.5), entry('Semester 2', 3.2)]

    const plan = planLocalDataImport(local, [])

    expect(plan.newEntries).toEqual(local)
    expect(plan.conflicts).toEqual([])
    expect(plan.degreeMismatch).toBe(false)
  })

  it('lists a semester that exists in both places with different grades as a conflict', () => {
    const local = [entry('Semester 1', 3.1, { grades: { CS101: 'B' } })]
    const cloud = [entry('Semester 1', 3.5)]

    const plan = planLocalDataImport(local, cloud)

    expect(plan.newEntries).toEqual([])
    expect(plan.conflicts).toEqual([{ semester: 'Semester 1', local: local[0], cloud: cloud[0] }])
  })

  it('only imports semesters the account does not have yet', () => {
    const local = [entry('Semester 1', 3.1, { grades: { CS101: 'B' } }), entry('Semester 3', 3.8)]
    const cloud = [entry('Semester 1', 3.5), entry('Semester 2', 3.0)]

    const plan = planLocalDataImport(local, cloud)

    expect(plan.newEntries).toEqual([local[1]])
    expect(plan.conflicts.map((c) => c.semester)).toEqual(['Semester 1'])
  })

  it('treats an identical copy as already imported (no conflict, nothing to write)', () => {
    const local = [entry('Semester 1', 3.5)]
    const cloud = [entry('Semester 1', 3.5, { id: 'semester_1' })]

    const plan = planLocalDataImport(local, cloud)

    expect(plan.newEntries).toEqual([])
    expect(plan.conflicts).toEqual([])
  })

  it('matches semester names the same way they are stored (case and spaces ignored)', () => {
    const local = [entry('semester  1', 3.1, { grades: { CS101: 'B' } })]
    const cloud = [entry('Semester 1', 3.5)]

    const plan = planLocalDataImport(local, cloud)

    expect(plan.conflicts).toHaveLength(1)
    expect(plan.newEntries).toEqual([])
  })

  it('flags a different degree and names both degrees', () => {
    const local = [entry('Semester 1', 3.5, { degree: 'Data Science' })]
    const cloud = [entry('Semester 2', 3.0)]

    const plan = planLocalDataImport(local, cloud)

    expect(plan.degreeMismatch).toBe(true)
    expect(plan.localDegree).toBe('Data Science')
    expect(plan.cloudDegree).toBe('Software Engineering')
  })

  it('does not flag a degree mismatch when the account is empty or the degree is unknown', () => {
    expect(planLocalDataImport([entry('Semester 1', 3.5, { degree: 'Data Science' })], []).degreeMismatch).toBe(false)
    expect(
      planLocalDataImport([entry('Semester 1', 3.5, { degree: undefined })], [entry('Semester 2', 3.0)]).degreeMismatch
    ).toBe(false)
  })
})

describe('selectEntriesToImport', () => {
  const local = [entry('Semester 1', 3.1, { grades: { CS101: 'B' } }), entry('Semester 3', 3.8)]
  const cloud = [entry('Semester 1', 3.5)]
  const plan = planLocalDataImport(local, cloud)

  it('keeps the cloud versions by default: only new semesters are written', () => {
    expect(selectEntriesToImport(plan, 'keep-cloud')).toEqual([local[1]])
  })

  it('replaces conflicting semesters with the device versions only when asked', () => {
    expect(selectEntriesToImport(plan, 'use-device')).toEqual([local[1], local[0]])
  })
})
