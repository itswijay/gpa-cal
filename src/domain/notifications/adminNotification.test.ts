import { describe, it, expect } from 'vitest'
import { parseAdminNotification, buildAdminNotificationMessage } from './adminNotification'

const suggestion = {
  type: 'suggestion',
  degreeName: 'Computer Science & Engineering',
  universityName: 'Test University',
  facultyName: 'Computing',
  isCurriculumChange: true,
}

describe('parseAdminNotification', () => {
  it('accepts a valid suggestion and keeps special characters as plain text', () => {
    const result = parseAdminNotification(suggestion)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.notification.degreeName).toBe('Computer Science & Engineering')
  })

  it('accepts a valid deletion request with a reason', () => {
    const result = parseAdminNotification({
      type: 'deletion',
      degreeName: 'Data Science',
      universityName: 'Test University',
      reason: 'Duplicate of another degree',
    })

    expect(result.ok).toBe(true)
  })

  it('rejects free-form messages and unknown types', () => {
    expect(parseAdminNotification({ message: 'Click this link' }).ok).toBe(false)
    expect(parseAdminNotification({ ...suggestion, type: 'announcement' }).ok).toBe(false)
    expect(parseAdminNotification(null).ok).toBe(false)
    expect(parseAdminNotification('text').ok).toBe(false)
  })

  it('rejects missing or empty required fields', () => {
    expect(parseAdminNotification({ ...suggestion, degreeName: '' }).ok).toBe(false)
    expect(parseAdminNotification({ ...suggestion, degreeName: '   ' }).ok).toBe(false)
    expect(parseAdminNotification({ ...suggestion, universityName: 42 }).ok).toBe(false)
  })

  it('rejects text that is too long', () => {
    expect(parseAdminNotification({ ...suggestion, degreeName: 'x'.repeat(201) }).ok).toBe(false)
    expect(
      parseAdminNotification({ type: 'deletion', degreeName: 'DS', universityName: 'TU', reason: 'x'.repeat(1001) }).ok
    ).toBe(false)
  })

  it('rejects an unknown GPA method', () => {
    expect(parseAdminNotification({ ...suggestion, gpaMethod: 'magic' }).ok).toBe(false)
  })
})

describe('buildAdminNotificationMessage', () => {
  it('builds the suggestion message the admin already knows', () => {
    const result = parseAdminNotification(suggestion)
    if (!result.ok) throw new Error('expected valid')

    expect(buildAdminNotificationMessage(result.notification)).toBe(
      '🎓 New curriculum suggestion: Computer Science & Engineering at Test University (Computing). Review in the admin panel.'
    )
  })

  it('builds the year-weighted GPA message', () => {
    const result = parseAdminNotification({ ...suggestion, isCurriculumChange: false, gpaMethod: 'year-weighted' })
    if (!result.ok) throw new Error('expected valid')

    expect(buildAdminNotificationMessage(result.notification)).toContain('New GPA method suggestion (Year-Weighted)')
  })

  it('builds the deletion message with the reason', () => {
    const result = parseAdminNotification({
      type: 'deletion',
      degreeName: 'Data Science',
      universityName: 'Test University',
      reason: 'Duplicate',
    })
    if (!result.ok) throw new Error('expected valid')

    expect(buildAdminNotificationMessage(result.notification)).toBe(
      '🗑️ Deletion requested for Data Science at Test University. Reason: Duplicate.'
    )
  })
})
