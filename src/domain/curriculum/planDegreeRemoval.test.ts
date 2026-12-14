import { describe, it, expect } from 'vitest'
import { planDegreeRemoval } from './planDegreeRemoval'

const semesters = { 'Semester 1': { core: [], electiveCreditsRequired: 0 } }
const gpaConfig = { defaultMethod: 'normal' as const }

describe('planDegreeRemoval', () => {
  it('removes just the degree when its faculty has other degrees', () => {
    const paths = planDegreeRemoval(
      { faculties: { Computing: { 'Data Science': semesters, 'Software Engineering': semesters } } },
      'Computing',
      'Data Science'
    )

    expect(paths).toEqual([['faculties', 'Computing', 'Data Science']])
  })

  it('removes the whole faculty when the degree was its only one', () => {
    const paths = planDegreeRemoval(
      { faculties: { Computing: { 'Data Science': semesters }, Science: { Physics: semesters } } },
      'Computing',
      'Data Science'
    )

    expect(paths).toEqual([['faculties', 'Computing']])
  })

  it('also removes the degree GPA settings, or the whole faculty entry when nothing else is left', () => {
    expect(
      planDegreeRemoval(
        {
          faculties: { Computing: { 'Data Science': semesters, SE: semesters } },
          gpaConfigs: { Computing: { 'Data Science': gpaConfig, SE: gpaConfig } },
        },
        'Computing',
        'Data Science'
      )
    ).toEqual([
      ['faculties', 'Computing', 'Data Science'],
      ['gpaConfigs', 'Computing', 'Data Science'],
    ])

    expect(
      planDegreeRemoval(
        {
          faculties: { Computing: { 'Data Science': semesters, SE: semesters } },
          gpaConfigs: { Computing: { 'Data Science': gpaConfig } },
        },
        'Computing',
        'Data Science'
      )
    ).toEqual([
      ['faculties', 'Computing', 'Data Science'],
      ['gpaConfigs', 'Computing'],
    ])
  })

  it('returns nothing when the degree is not in the public list', () => {
    expect(planDegreeRemoval({ faculties: { Computing: { SE: semesters } } }, 'Computing', 'Data Science')).toEqual([])
    expect(planDegreeRemoval({}, 'Computing', 'Data Science')).toEqual([])
  })

  it('keeps names with dots or spaces as single path parts', () => {
    const paths = planDegreeRemoval(
      { faculties: { 'Faculty of Comp. Sci.': { 'B.Sc. (Hons) IT': semesters, Other: semesters } } },
      'Faculty of Comp. Sci.',
      'B.Sc. (Hons) IT'
    )

    expect(paths).toEqual([['faculties', 'Faculty of Comp. Sci.', 'B.Sc. (Hons) IT']])
  })
})
