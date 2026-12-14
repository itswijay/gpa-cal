import { describe, it, expect } from 'vitest'
import {
  classifyGpa,
  roundGpaForClass,
  findClassBoundaries,
  bestReachableClass,
  type ClassBoundary,
} from './degreeClass'

const susl = findClassBoundaries('SUSL', 'Computing') as ClassBoundary[]

describe('roundGpaForClass', () => {
  it('rounds to 2 decimals the way the handbooks do', () => {
    expect(roundGpaForClass(3.694)).toBe(3.69)
    expect(roundGpaForClass(3.695)).toBe(3.7) // floating point would give 3.69
    expect(roundGpaForClass(3.3)).toBe(3.3)
  })
})

describe('findClassBoundaries', () => {
  it('FAS and FOC use 2.70 for Second Lower', () => {
    for (const faculty of ['Computing', 'Applied Sciences']) {
      const b = findClassBoundaries('SUSL', faculty)!
      expect(b.map((c) => c.minGpa)).toEqual([3.7, 3.3, 2.7, 2.0])
    }
  })

  it('FOMS uses 3.00 for Second Lower', () => {
    const b = findClassBoundaries('SUSL', 'Management Studies')!
    expect(b.map((c) => c.minGpa)).toEqual([3.7, 3.3, 3.0, 2.0])
  })

  it('matches the university code in any letter case', () => {
    expect(findClassBoundaries('susl', 'Computing')).not.toBeNull()
  })

  it('returns null for faculties without known rules', () => {
    expect(findClassBoundaries('SUSL', 'Agricultural Sciences')).toBeNull()
    expect(findClassBoundaries('SLIIT', 'Faculty of Business')).toBeNull()
    expect(findClassBoundaries(undefined, undefined)).toBeNull()
  })
})

describe('classifyGpa', () => {
  it('places a GPA in its class and shows the gap to the next one', () => {
    const r = classifyGpa(3.45, susl)
    expect(r.current?.label).toBe('Second Class (Upper Division)')
    expect(r.next?.label).toBe('First Class')
    expect(r.gapToNext).toBe(0.25)
  })

  it('First Class has no next class', () => {
    const r = classifyGpa(3.82, susl)
    expect(r.current?.label).toBe('First Class')
    expect(r.next).toBeNull()
    expect(r.gapToNext).toBeNull()
  })

  it('boundaries are inclusive and use the rounded GPA', () => {
    expect(classifyGpa(3.7, susl).current?.label).toBe('First Class')
    expect(classifyGpa(3.695, susl).current?.label).toBe('First Class')
    expect(classifyGpa(3.694, susl).current?.label).toBe('Second Class (Upper Division)')
    expect(classifyGpa(2.7, susl).current?.label).toBe('Second Class (Lower Division)')
  })

  it('below Pass has no class and points to Pass', () => {
    const r = classifyGpa(1.85, susl)
    expect(r.current).toBeNull()
    expect(r.next?.label).toBe('Pass')
    expect(r.gapToNext).toBe(0.15)
  })

  it('gaps are clean 2-decimal numbers', () => {
    expect(classifyGpa(3.01, susl).gapToNext).toBe(0.29)
  })
})

describe('bestReachableClass', () => {
  const oneSemester = [{ gpa: 3.3, credits: 20 }]

  it('picks the highest class still possible and the average it needs', () => {
    // 3.3 over 1 of 8 semesters: First needs (3.7 x 8 - 3.3) / 7 = 3.757
    const r = bestReachableClass({ semesters: oneSemester, totalSemesters: 8, boundaries: susl })
    expect(r?.boundary.label).toBe('First Class')
    expect(r?.requiredGpa).toBeCloseTo(3.757, 3)
  })

  it('skips classes that need more than 4.0', () => {
    // 2.0 over 6 of 8 semesters: First needs 8.8, Upper needs 7.2, Lower needs 4.8,
    // Pass needs 2.0
    const semesters = Array.from({ length: 6 }, () => ({ gpa: 2.0, credits: 20 }))
    const r = bestReachableClass({ semesters, totalSemesters: 8, boundaries: susl })
    expect(r?.boundary.label).toBe('Pass')
    expect(r?.requiredGpa).toBeCloseTo(2.0, 6)
  })

  it('returns null when no semesters remain', () => {
    const r = bestReachableClass({ semesters: oneSemester, totalSemesters: 1, boundaries: susl })
    expect(r).toBeNull()
  })

  it('returns null when even Pass is out of reach', () => {
    const semesters = Array.from({ length: 7 }, () => ({ gpa: 0.5, credits: 20 }))
    const r = bestReachableClass({ semesters, totalSemesters: 8, boundaries: susl })
    expect(r).toBeNull()
  })
})
