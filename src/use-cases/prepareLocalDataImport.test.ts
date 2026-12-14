import { describe, it, expect, vi, beforeEach } from 'vitest'
import { prepareLocalDataImport } from './prepareLocalDataImport'
import { getSemesterData } from '../adapters/firebase/gpaRepository'
import type { GPAEntry } from '../data/types'

vi.mock('../adapters/firebase/gpaRepository', () => ({
  getSemesterData: vi.fn(),
}))

const entry = (semester: string, gpa: number): GPAEntry => ({
  semester,
  gpa,
  credits: 15,
  grades: { CS101: gpa >= 3.5 ? 'A' : 'B' },
  faculty: 'Computing',
  degree: 'Software Engineering',
})

describe('prepareLocalDataImport use-case', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the latest cloud semesters and compares them with the device data', async () => {
    vi.mocked(getSemesterData).mockResolvedValue([entry('Semester 1', 3.5)])
    const local = [entry('Semester 1', 3.1), entry('Semester 2', 3.6)]

    const plan = await prepareLocalDataImport('user123', local)

    expect(getSemesterData).toHaveBeenCalledWith('user123')
    expect(plan.newEntries.map((e) => e.semester)).toEqual(['Semester 2'])
    expect(plan.conflicts.map((c) => c.semester)).toEqual(['Semester 1'])
  })

  it('fails instead of importing blindly when the cloud data cannot be read', async () => {
    vi.mocked(getSemesterData).mockRejectedValue(new Error('offline'))

    await expect(prepareLocalDataImport('user123', [entry('Semester 1', 3.5)])).rejects.toThrow('offline')
  })
})
