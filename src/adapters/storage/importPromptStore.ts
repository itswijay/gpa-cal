const IMPORT_PROMPT_DISMISSED_KEY = 'importPromptDismissed'

/**
 * Remembers, for the current browser session only, that the user closed the
 * "Import Your Data?" prompt without choosing. sessionStorage is cleared when the
 * tab is closed, so the prompt comes back on the next visit.
 */
export function wasImportPromptDismissed(): boolean {
  return sessionStorage.getItem(IMPORT_PROMPT_DISMISSED_KEY) === 'true'
}

export function markImportPromptDismissed(): void {
  sessionStorage.setItem(IMPORT_PROMPT_DISMISSED_KEY, 'true')
}

export function resetImportPromptDismissed(): void {
  sessionStorage.removeItem(IMPORT_PROMPT_DISMISSED_KEY)
}
