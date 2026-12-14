import type { GpaClassResult } from '../../../domain/gpa/degreeClass'

interface DegreeClassNoteProps {
  result: GpaClassResult
}

/** Shows which degree class the current GPA falls in, and how far the next one is. */
export function DegreeClassNote({ result }: DegreeClassNoteProps) {
  const { current, next, gapToNext } = result
  const isTopClass = current !== null && next === null

  let headline: string
  if (isTopClass) {
    headline = `Congratulations! Your GPA is in the ${current.label} range.`
  } else if (current) {
    headline = `Your GPA is in the ${current.label} range.`
  } else {
    headline = `Your GPA is below the ${next?.minGpa.toFixed(2)} needed to pass.`
  }

  const nextStep =
    next && gapToNext !== null
      ? `${gapToNext.toFixed(2)} more to reach ${next.label}.`
      : null

  return (
    <div className="mt-3 mx-auto max-w-sm text-center">
      <p
        className={`text-sm font-medium ${
          isTopClass
            ? 'text-emerald-600 dark:text-emerald-400'
            : current
            ? 'text-foreground'
            : 'text-amber-600 dark:text-amber-400'
        }`}
      >
        {headline}
      </p>
      {nextStep && <p className="text-sm text-muted-foreground mt-0.5">{nextStep}</p>}
      <p className="text-[11px] text-muted-foreground/80 mt-1.5">
        Unofficial. Your university awards the class at the end of the degree, and every
        course needs at least a D.
      </p>
    </div>
  )
}
