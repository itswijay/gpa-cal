import type { GPAEntry } from '../../data/types'

export interface ImportConflict {
  semester: string
  local: GPAEntry
  cloud: GPAEntry
}

export interface LocalDataImportPlan {
  /** Semesters that exist only on this device: always safe to import. */
  newEntries: GPAEntry[]
  /** Semesters that exist in both places with different grades: the user must choose. */
  conflicts: ImportConflict[]
  /** True when the device data belongs to a different degree than the account. */
  degreeMismatch: boolean
  localDegree?: string
  cloudDegree?: string
}

export type ImportChoice = 'keep-cloud' | 'use-device'

// Same matching as the stored document IDs: case and spacing do not matter
const semesterKey = (semester: string) => semester.trim().replace(/\s+/g, ' ').toLowerCase()

const degreeKey = (entry: GPAEntry) =>
  entry.faculty && entry.degree ? `${entry.faculty}|${entry.degree}` : null

const sortedGrades = (grades: Record<string, string> = {}) =>
  JSON.stringify(Object.keys(grades).sort().map((code) => [code, grades[code]]))

const isSameEntry = (a: GPAEntry, b: GPAEntry) =>
  a.gpa === b.gpa &&
  a.credits === b.credits &&
  Boolean(a.isDraft) === Boolean(b.isDraft) &&
  sortedGrades(a.grades) === sortedGrades(b.grades)

/**
 * Compares the guest semesters on this device with the semesters already in the
 * account, so an import never silently overwrites cloud data.
 */
export function planLocalDataImport(
  localEntries: GPAEntry[],
  cloudEntries: GPAEntry[]
): LocalDataImportPlan {
  const cloudBySemester = new Map(cloudEntries.map((entry) => [semesterKey(entry.semester), entry]))

  const newEntries: GPAEntry[] = []
  const conflicts: ImportConflict[] = []

  for (const local of localEntries) {
    const cloud = cloudBySemester.get(semesterKey(local.semester))
    if (!cloud) {
      newEntries.push(local)
    } else if (!isSameEntry(local, cloud)) {
      conflicts.push({ semester: cloud.semester, local, cloud })
    }
    // An identical copy is already in the account: nothing to do
  }

  const cloudDegreeKeys = new Set(cloudEntries.map(degreeKey).filter(Boolean))
  const mismatchedLocal = localEntries.find((entry) => {
    const key = degreeKey(entry)
    return key !== null && cloudDegreeKeys.size > 0 && !cloudDegreeKeys.has(key)
  })
  const cloudWithDegree = cloudEntries.find((entry) => degreeKey(entry) !== null)

  return {
    newEntries,
    conflicts,
    degreeMismatch: Boolean(mismatchedLocal),
    localDegree: mismatchedLocal?.degree,
    cloudDegree: mismatchedLocal ? cloudWithDegree?.degree : undefined,
  }
}

/**
 * Picks the semesters to write to the account. "keep-cloud" (the safe default)
 * writes only new semesters; "use-device" also replaces the conflicting ones.
 */
export function selectEntriesToImport(plan: LocalDataImportPlan, choice: ImportChoice): GPAEntry[] {
  if (choice === 'use-device') {
    return [...plan.newEntries, ...plan.conflicts.map((conflict) => conflict.local)]
  }
  return plan.newEntries
}
