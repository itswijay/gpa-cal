import { describe, it, expect } from 'vitest'
import { shouldPromptLocalDataImport } from './shouldPromptLocalDataImport'

describe('shouldPromptLocalDataImport', () => {
  it('prompts a signed-in user who still has guest data on this device', () => {
    expect(
      shouldPromptLocalDataImport({
        isAuthenticated: true,
        localEntryCount: 3,
        dismissedThisSession: false,
      })
    ).toBe(true)
  })

  it('does not prompt a guest (not signed in)', () => {
    expect(
      shouldPromptLocalDataImport({
        isAuthenticated: false,
        localEntryCount: 3,
        dismissedThisSession: false,
      })
    ).toBe(false)
  })

  it('does not prompt when there is no guest data to import', () => {
    expect(
      shouldPromptLocalDataImport({
        isAuthenticated: true,
        localEntryCount: 0,
        dismissedThisSession: false,
      })
    ).toBe(false)
  })

  it('does not prompt again in the same session after the user closed it', () => {
    expect(
      shouldPromptLocalDataImport({
        isAuthenticated: true,
        localEntryCount: 3,
        dismissedThisSession: true,
      })
    ).toBe(false)
  })
})
