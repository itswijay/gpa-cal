export interface PublicCurriculumData {
  faculties?: Record<string, Record<string, unknown>>
  gpaConfigs?: Record<string, Record<string, unknown>>
}

/**
 * Works out which entries of a public university document must be deleted to
 * remove one degree. Each result is a field path (a list of map keys, so names
 * containing dots or spaces stay intact). A faculty left with no degrees, or no
 * GPA settings, is removed as a whole instead of being left empty.
 */
export function planDegreeRemoval(
  data: PublicCurriculumData,
  facultyName: string,
  degreeName: string
): string[][] {
  const paths: string[][] = []

  for (const field of ['faculties', 'gpaConfigs'] as const) {
    const faculty = data[field]?.[facultyName]
    if (!faculty || !(degreeName in faculty)) continue

    const isOnlyDegree = Object.keys(faculty).length === 1
    paths.push(isOnlyDegree ? [field, facultyName] : [field, facultyName, degreeName])
  }

  return paths
}
