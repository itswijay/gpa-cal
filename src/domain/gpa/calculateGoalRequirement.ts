export interface GoalSemesterInput {
  gpa: number
  credits: number
}

export type GoalStatus = 'none' | 'completed' | 'on_track' | 'challenging' | 'impossible'

export interface GoalRequirementInput {
  /** Completed (non-draft) semesters. */
  semesters: GoalSemesterInput[]
  targetGpa: number | null
  /** How many semesters the whole degree has. */
  totalSemesters: number
  /**
   * The GPA the main page shows, when it is not the plain credit-weighted one
   * (for example a year-weighted FGPA). Used for the current GPA and progress.
   */
  shownGpa?: number
}

export interface GoalRequirementResult {
  currentGpa: number
  remainingCount: number
  /** Average needed in each remaining semester; null when nothing remains or no target. */
  requiredGpa: number | null
  progressPercentage: number
  status: GoalStatus
}

/**
 * Works out where a student stands against a target GPA.
 * Everything is credit-weighted, like the main page. Future semesters are
 * assumed to carry the average credits of the completed ones, since their
 * real credits are not known yet.
 */
export function calculateGoalRequirement({
  semesters,
  targetGpa,
  totalSemesters,
  shownGpa,
}: GoalRequirementInput): GoalRequirementResult {
  let earnedPoints = 0
  let earnedCredits = 0
  for (const semester of semesters) {
    const gpa = Number(semester.gpa)
    const credits = Number(semester.credits)
    if (!Number.isFinite(gpa) || !Number.isFinite(credits) || credits <= 0) continue
    earnedPoints += gpa * credits
    earnedCredits += credits
  }

  const weightedGpa =
    earnedCredits > 0 ? parseFloat((earnedPoints / earnedCredits).toFixed(3)) : 0
  const currentGpa = shownGpa ?? weightedGpa
  const remainingCount = Math.max(0, totalSemesters - semesters.length)

  if (targetGpa === null) {
    return { currentGpa, remainingCount, requiredGpa: null, progressPercentage: 0, status: 'none' }
  }

  const progressPercentage =
    currentGpa > 0 && targetGpa > 0 ? Math.min(100, (currentGpa / targetGpa) * 100) : 0

  if (remainingCount === 0) {
    return {
      currentGpa,
      remainingCount,
      requiredGpa: null,
      progressPercentage,
      status: currentGpa >= targetGpa ? 'completed' : 'impossible',
    }
  }

  let requiredGpa: number
  if (earnedCredits === 0) {
    // Nothing earned yet: every remaining semester just needs the target
    requiredGpa = targetGpa
  } else {
    const creditsPerSemester = earnedCredits / semesters.length
    const remainingCredits = remainingCount * creditsPerSemester
    const neededPoints = targetGpa * (earnedCredits + remainingCredits)
    requiredGpa = (neededPoints - earnedPoints) / remainingCredits
  }

  let status: GoalStatus
  if (requiredGpa > 4.0) status = 'impossible'
  else if (requiredGpa <= targetGpa) status = 'on_track'
  else status = 'challenging'

  return { currentGpa, remainingCount, requiredGpa, progressPercentage, status }
}
