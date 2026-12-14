import { describe, it, expect } from 'vitest'
import { buildImportPreferences } from './buildImportPreferences'

describe('buildImportPreferences', () => {
  it('includes both faculty and degree when they are saved', () => {
    expect(buildImportPreferences('Computing', 'Software Engineering')).toEqual({
      faculty: 'Computing',
      degree: 'Software Engineering',
    })
  })

  it('leaves out a missing faculty instead of sending undefined', () => {
    const result = buildImportPreferences(null, 'Software Engineering')

    expect(result).toEqual({ degree: 'Software Engineering' })
    expect('faculty' in result).toBe(false)
  })

  it('leaves out a missing degree instead of sending undefined', () => {
    const result = buildImportPreferences('Computing', null)

    expect(result).toEqual({ faculty: 'Computing' })
    expect('degree' in result).toBe(false)
  })

  it('returns an empty object when nothing is saved', () => {
    expect(buildImportPreferences(null, null)).toEqual({})
    expect(buildImportPreferences('', '')).toEqual({})
  })
})
