export interface ShouldPromptLocalDataImportInput {
  isAuthenticated: boolean
  /** Number of guest semesters saved on this device that are not in the account yet. */
  localEntryCount: number
  /** True when the user already closed the import prompt in this browser session. */
  dismissedThisSession: boolean
}

/**
 * Decides whether to ask a signed-in user to import the guest data saved on this device.
 * The prompt keeps coming back (once per session) until the user imports the data or
 * chooses to start fresh, so guest data is never silently forgotten.
 */
export function shouldPromptLocalDataImport({
  isAuthenticated,
  localEntryCount,
  dismissedThisSession,
}: ShouldPromptLocalDataImportInput): boolean {
  return isAuthenticated && localEntryCount > 0 && !dismissedThisSession
}
