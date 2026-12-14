import type { Subject } from '../../data/types'

export interface ElectiveValidationResult {
  allCoreGradesSelected: boolean
  isElectiveCreditValid: boolean
  hasExcessElectiveCredits: boolean
  /**
   * False when the semester has no core subjects and no elective credits required,
   * so there is nothing to grade (for example, the curriculum has not loaded yet).
   * Such a semester must never be treated as complete.
   */
  hasSubjectsToGrade: boolean
}

/**
 * Validate elective credits selection and core subject completion status.
 */
export function validateElectiveCredits(
  subjects: Subject[],
  grades: Record<string, string>,
  selectedElectiveCredits: number,
  electiveCreditsRequired: number
): ElectiveValidationResult {
  const allCoreGradesSelected = subjects.every(
    (sub) => !!grades[sub.code]
  )
  const isElectiveCreditValid = selectedElectiveCredits === electiveCreditsRequired
  const hasExcessElectiveCredits = selectedElectiveCredits > electiveCreditsRequired
  const hasSubjectsToGrade = subjects.length > 0 || electiveCreditsRequired > 0

  return {
    allCoreGradesSelected,
    isElectiveCreditValid,
    hasExcessElectiveCredits,
    hasSubjectsToGrade,
  }
}
