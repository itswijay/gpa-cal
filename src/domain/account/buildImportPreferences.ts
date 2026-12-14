export interface ImportPreferences {
  faculty?: string
  degree?: string
}

/**
 * Builds the profile preferences saved when guest data is imported.
 * A missing faculty or degree is left out completely: Firestore rejects fields
 * set to undefined, which used to make every import fail.
 */
export function buildImportPreferences(
  faculty: string | null,
  degree: string | null
): ImportPreferences {
  return {
    ...(faculty ? { faculty } : {}),
    ...(degree ? { degree } : {}),
  }
}
