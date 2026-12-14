import { calculateGoalRequirement, type GoalSemesterInput } from './calculateGoalRequirement'

export interface ClassBoundary {
  /** Full name, as the handbook writes it. */
  label: string
  /** Short name for buttons. */
  shortLabel: string
  /** Lowest GPA (rounded to 2 decimals) that earns this class. */
  minGpa: number
}

// Highest class first.
const SUSL_FAS_FOC: ClassBoundary[] = [
  { label: 'First Class', shortLabel: 'First', minGpa: 3.7 },
  { label: 'Second Class (Upper Division)', shortLabel: 'Second Upper', minGpa: 3.3 },
  { label: 'Second Class (Lower Division)', shortLabel: 'Second Lower', minGpa: 2.7 },
  { label: 'Pass', shortLabel: 'Pass', minGpa: 2.0 },
]

const SUSL_FOMS: ClassBoundary[] = [
  { label: 'First Class', shortLabel: 'First', minGpa: 3.7 },
  { label: 'Second Class (Upper Division)', shortLabel: 'Second Upper', minGpa: 3.3 },
  { label: 'Second Class (Lower Division)', shortLabel: 'Second Lower', minGpa: 3.0 },
  { label: 'Pass', shortLabel: 'Pass', minGpa: 2.0 },
]

/**
 * Class rules per university code and faculty name, taken from the student
 * handbooks (FAS 2022-23, FOC 2021-24, FOMS 2022-23). Every degree in a listed
 * faculty uses the same rules.
 */
const CLASS_BOUNDARIES: Record<string, Record<string, ClassBoundary[]>> = {
  SUSL: {
    'Applied Sciences': SUSL_FAS_FOC,
    Computing: SUSL_FAS_FOC,
    'Management Studies': SUSL_FOMS,
  },
}

export function findClassBoundaries(
  universityShort: string | undefined,
  faculty: string | undefined
): ClassBoundary[] | null {
  if (!universityShort || !faculty) return null
  return CLASS_BOUNDARIES[universityShort.toUpperCase()]?.[faculty] ?? null
}

/** Rounds to 2 decimals like the handbooks, without floating point slips (3.695 becomes 3.70). */
export function roundGpaForClass(gpa: number): number {
  return Math.round(Number((gpa * 100).toFixed(6))) / 100
}

export interface GpaClassResult {
  roundedGpa: number
  /** The class this GPA falls in; null when below the lowest one. */
  current: ClassBoundary | null
  /** The class just above; null when already in the top one. */
  next: ClassBoundary | null
  /** How much the rounded GPA must rise to reach the next class. */
  gapToNext: number | null
}

export function classifyGpa(gpa: number, boundaries: ClassBoundary[]): GpaClassResult {
  const roundedGpa = roundGpaForClass(gpa)
  const index = boundaries.findIndex((b) => roundedGpa >= b.minGpa)
  const current = index === -1 ? null : boundaries[index]
  const nextIndex = index === -1 ? boundaries.length - 1 : index - 1
  const next = nextIndex >= 0 ? boundaries[nextIndex] : null
  const gapToNext = next ? roundGpaForClass(next.minGpa - roundedGpa) : null
  return { roundedGpa, current, next, gapToNext }
}

export interface ReachableClass {
  boundary: ClassBoundary
  /** Average needed in each remaining semester (credit-weighted estimate). */
  requiredGpa: number
}

/**
 * The highest class still possible with the remaining semesters, or null when
 * no semesters remain or even the lowest class needs more than 4.0.
 */
export function bestReachableClass({
  semesters,
  totalSemesters,
  boundaries,
  shownGpa,
}: {
  semesters: GoalSemesterInput[]
  totalSemesters: number
  boundaries: ClassBoundary[]
  shownGpa?: number
}): ReachableClass | null {
  for (const boundary of boundaries) {
    const goal = calculateGoalRequirement({
      semesters,
      targetGpa: boundary.minGpa,
      totalSemesters,
      shownGpa,
    })
    if (goal.requiredGpa === null) return null
    if (goal.requiredGpa <= 4.0) return { boundary, requiredGpa: goal.requiredGpa }
  }
  return null
}
