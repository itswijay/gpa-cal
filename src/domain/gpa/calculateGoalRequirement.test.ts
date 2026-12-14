import { describe, it, expect } from 'vitest'
import { calculateGoalRequirement } from './calculateGoalRequirement'

// A light semester with a high GPA and a heavy one with a lower GPA:
// credit-weighted GPA is 3.300, a plain average would wrongly say 3.450.
const unevenSemesters = [
  { gpa: 3.9, credits: 12 },
  { gpa: 3.0, credits: 24 },
]

describe('calculateGoalRequirement', () => {
  it('current GPA is credit-weighted, not a plain average of semester GPAs', () => {
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: null,
      totalSemesters: 4,
    })
    expect(result.currentGpa).toBe(3.3)
  })

  it('required GPA assumes future semesters carry the average credits so far', () => {
    // Done: 36 credits, 118.8 grade points. Remaining: 2 x 18 = 36 credits.
    // Needed: 3.5 x 72 = 252 points, so (252 - 118.8) / 36 = 3.7
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.5,
      totalSemesters: 4,
    })
    expect(result.remainingCount).toBe(2)
    expect(result.requiredGpa).toBeCloseTo(3.7, 6)
    expect(result.status).toBe('challenging')
  })

  it('equal credits give the same answer as the old plain-average maths', () => {
    const result = calculateGoalRequirement({
      semesters: [
        { gpa: 3.2, credits: 16 },
        { gpa: 3.4, credits: 16 },
      ],
      targetGpa: 3.5,
      totalSemesters: 4,
    })
    // (3.5 x 4 - 6.6) / 2 = 3.7
    expect(result.currentGpa).toBe(3.3)
    expect(result.requiredGpa).toBeCloseTo(3.7, 6)
  })

  it('is on track when the needed average is at or below the target', () => {
    const result = calculateGoalRequirement({
      semesters: [{ gpa: 3.8, credits: 20 }],
      targetGpa: 3.5,
      totalSemesters: 4,
    })
    expect(result.status).toBe('on_track')
    expect(result.requiredGpa).toBeCloseTo(3.4, 6)
  })

  it('is impossible when the needed average is above 4.0', () => {
    const result = calculateGoalRequirement({
      semesters: [
        { gpa: 2.0, credits: 20 },
        { gpa: 2.0, credits: 20 },
      ],
      targetGpa: 3.9,
      totalSemesters: 4,
    })
    expect(result.status).toBe('impossible')
    expect(result.requiredGpa).toBeGreaterThan(4)
  })

  it('with no target set, the status is none and nothing is required', () => {
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: null,
      totalSemesters: 4,
    })
    expect(result.status).toBe('none')
    expect(result.requiredGpa).toBeNull()
    expect(result.progressPercentage).toBe(0)
  })

  it('when all semesters are done, the goal is completed or missed by the current GPA', () => {
    const reached = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.3,
      totalSemesters: 2,
    })
    expect(reached.remainingCount).toBe(0)
    expect(reached.status).toBe('completed')
    expect(reached.requiredGpa).toBeNull()

    const missed = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.4,
      totalSemesters: 2,
    })
    expect(missed.status).toBe('impossible')
  })

  it('more semesters done than planned counts as no semesters remaining', () => {
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.0,
      totalSemesters: 1,
    })
    expect(result.remainingCount).toBe(0)
    expect(result.status).toBe('completed')
  })

  it('uses the GPA shown on the main page when one is given (FGPA degrees)', () => {
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.5,
      totalSemesters: 2,
      shownGpa: 3.55,
    })
    expect(result.currentGpa).toBe(3.55)
    expect(result.status).toBe('completed')
    expect(result.progressPercentage).toBe(100)
  })

  it('progress is the current GPA as a share of the target, capped at 100', () => {
    const result = calculateGoalRequirement({
      semesters: unevenSemesters,
      targetGpa: 3.5,
      totalSemesters: 4,
    })
    expect(result.progressPercentage).toBeCloseTo((3.3 / 3.5) * 100, 6)
  })

  it('with no completed semesters, the whole target is needed and nothing is NaN', () => {
    const result = calculateGoalRequirement({
      semesters: [],
      targetGpa: 3.5,
      totalSemesters: 8,
    })
    expect(result.currentGpa).toBe(0)
    expect(result.remainingCount).toBe(8)
    expect(result.requiredGpa).toBe(3.5)
    expect(result.status).toBe('on_track')
  })

  it('semesters saved with zero credits do not produce NaN', () => {
    const result = calculateGoalRequirement({
      semesters: [{ gpa: 3.0, credits: 0 }],
      targetGpa: 3.5,
      totalSemesters: 4,
    })
    expect(Number.isNaN(result.currentGpa)).toBe(false)
    expect(result.requiredGpa).toBe(3.5)
  })

  it('accepts GPAs saved as text (older local data)', () => {
    const result = calculateGoalRequirement({
      semesters: [
        { gpa: '3.9' as unknown as number, credits: 12 },
        { gpa: '3.0' as unknown as number, credits: 24 },
      ],
      targetGpa: null,
      totalSemesters: 4,
    })
    expect(result.currentGpa).toBe(3.3)
  })
})
