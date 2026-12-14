import { useNavigate } from 'react-router-dom'
import { useTheme } from '../components/theme-provider'
import {
  Sun,
  Moon,
  Trash2,
  Edit3,
  Github,
  BarChart3,
  HelpCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import CountUp from 'react-countup'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { useFirebaseData } from '../hooks/useFirebaseData'
import { LoginButton } from '../components/auth/LoginButton'
import { UserAvatar } from '../components/auth/UserAvatar'
import { AnalyticsDialog } from '../components/auth/AnalyticsDialog'
import { MigrationDialog } from '../components/auth/MigrationDialog'
import { HowToUseDialog } from '../components/HowToUseDialog'
import { Spinner } from '../components/ui/spinner'
import { GPAChart } from '../components/analytics/GPAChart'
import { GpaFormulaCard } from '../components/analytics/GpaFormulaCard'
import { deleteSemesterData } from '../../adapters/firebase/gpaRepository'
import { calculateCumulativeGpa } from '../../domain/gpa/calculateCumulativeGpa'
import { calculateYearWeightedGpa } from '../../domain/gpa/calculateYearWeightedGpa'
import { classifyGpa, findClassBoundaries } from '../../domain/gpa/degreeClass'
import { DegreeClassNote } from '../components/analytics/DegreeClassNote'
import { useResolvedGpaConfig } from '../hooks/useResolvedGpaConfig'
import { readLocalGpaData } from '../../adapters/storage/localGpaStore'
import {
  wasImportPromptDismissed,
  markImportPromptDismissed,
  resetImportPromptDismissed,
} from '../../adapters/storage/importPromptStore'
import { shouldPromptLocalDataImport } from '../../domain/account/shouldPromptLocalDataImport'

type Grade = {
  gpa: number
  semester: string
  credits: number
  grades?: Record<string, string>
  faculty?: string
  degree?: string
  university?: string
  isDraft?: boolean
}

const MainPage = () => {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { user, isAuthenticated, isGuest, loading } = useAuth()
  const { data: firebaseData } = useFirebaseData()
  const [semesters, setSemesters] = useState<Grade[]>([])
  const [showAnalyticsDialog, setShowAnalyticsDialog] = useState(false)
  const [showMigrationDialog, setShowMigrationDialog] = useState(false)
  const [showHowToUseDialog, setShowHowToUseDialog] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)

  const nonDraftSemesters = semesters.filter((s) => !s.isDraft)
  const activeDegreeEntry = nonDraftSemesters[0]

  const { config: resolvedGpaConfig } = useResolvedGpaConfig({
    faculty: activeDegreeEntry?.faculty,
    degree: activeDegreeEntry?.degree,
    universityShort: activeDegreeEntry?.university,
    userId: user?.uid,
  })

  // Detect sign-out by checking if user becomes null
  useEffect(() => {
    if (isSigningOut && !user && !isAuthenticated) {
      setTimeout(() => {
        setIsSigningOut(false)
      }, 1000)
    }
  }, [user, isAuthenticated, isSigningOut])

  useEffect(() => {
    const toastMessage = localStorage.getItem('showToast')
    if (toastMessage) {
      toast.success(toastMessage)
      localStorage.removeItem('showToast')
    }

    const justSignedIn = localStorage.getItem('justSignedIn')
    if (justSignedIn && isAuthenticated) {
      localStorage.removeItem('justSignedIn')
      // A fresh sign-in always asks again, even if the prompt was closed earlier
      resetImportPromptDismissed()
    }

    // Keep offering the import until the user imports or chooses "Start Fresh"
    if (
      shouldPromptLocalDataImport({
        isAuthenticated,
        localEntryCount: readLocalGpaData().length,
        dismissedThisSession: wasImportPromptDismissed(),
      })
    ) {
      setShowMigrationDialog(true)
    }
  }, [isAuthenticated])

  // Load data based on authentication status
  useEffect(() => {
    if (isAuthenticated) {
      const sortedData = [...firebaseData].sort((a, b) => {
        const semesterA = parseInt(a.semester.split(' ')[1])
        const semesterB = parseInt(b.semester.split(' ')[1])
        return semesterA - semesterB
      })
      setSemesters(sortedData)
    } else if (isGuest) {
      const savedData = JSON.parse(
        localStorage.getItem('gpaData') || '[]'
      ) as Grade[]
      const sortedData = [...savedData].sort((a, b) => {
        const semesterA = parseInt(a.semester.split(' ')[1])
        const semesterB = parseInt(b.semester.split(' ')[1])
        return semesterA - semesterB
      })
      setSemesters(sortedData)
    }
  }, [isAuthenticated, isGuest, firebaseData])

  const calculateGPA = () => {
    if (resolvedGpaConfig.defaultMethod === 'year-weighted' && resolvedGpaConfig.yearWeightedConfig) {
      return calculateYearWeightedGpa(semesters, resolvedGpaConfig.yearWeightedConfig)
    }
    return calculateCumulativeGpa(semesters)
  }

  const classBoundaries = findClassBoundaries(
    activeDegreeEntry?.university,
    activeDegreeEntry?.faculty
  )

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to clear all GPA data?')) {
      localStorage.removeItem('gpaData')
      localStorage.removeItem('lockedUniversity')
      localStorage.removeItem('lockedFaculty')
      localStorage.removeItem('lockedDegree')
      localStorage.removeItem('gpaSelections')
      setSemesters([])

      if (isAuthenticated && user) {
        try {
          const deletePromises = firebaseData.map((entry) =>
            deleteSemesterData(user.uid, entry.semester)
          )
          await Promise.all(deletePromises)
          toast.success('All semester data successfully cleared from cloud!')
        } catch (error) {
          console.error('Error clearing cloud semester data:', error)
          toast.error('Failed to clear cloud data. Please try again.')
        }
      } else {
        toast.success('All local semester data successfully cleared!')
      }
    }
  }

  const handleEditSemester = (semester: Grade) => {
    if (!semester.grades || Object.keys(semester.grades).length === 0) {
      if (
        window.confirm(
          `This semester was saved before the edit feature was available. ` +
            `You can still edit it, but you'll need to re-enter all the grades. ` +
            `Do you want to continue?`
        )
      ) {
        localStorage.setItem('editingSemester', JSON.stringify(semester))
        navigate('/addGrades')
      }
    } else {
      localStorage.setItem('editingSemester', JSON.stringify(semester))
      navigate('/addGrades')
    }
  }

  const handleDeleteSemester = async (semesterToDelete: string) => {
    if (
      window.confirm(`Are you sure you want to delete ${semesterToDelete}?`)
    ) {
      try {
        if (isAuthenticated && user) {
          await deleteSemesterData(user.uid, semesterToDelete)
          const updatedSemesters = semesters
            .filter((sem) => sem.semester !== semesterToDelete)
            .sort((a, b) => {
              const semesterA = parseInt(a.semester.split(' ')[1])
              const semesterB = parseInt(b.semester.split(' ')[1])
              return semesterA - semesterB
            })
          setSemesters(updatedSemesters)
          toast.success(`${semesterToDelete} has been deleted`)
        } else {
          const updatedSemesters = semesters
            .filter((sem) => sem.semester !== semesterToDelete)
            .sort((a, b) => {
              const semesterA = parseInt(a.semester.split(' ')[1])
              const semesterB = parseInt(b.semester.split(' ')[1])
              return semesterA - semesterB
            })
          localStorage.setItem('gpaData', JSON.stringify(updatedSemesters))
          setSemesters(updatedSemesters)
          toast.success(`${semesterToDelete} has been deleted`)
        }
      } catch (error) {
        console.error('Error deleting semester:', error)
        toast.error('Failed to delete semester')
      }
    }
  }

  const rowVariants = {
    initial: {
      opacity: 0,
      y: 20,
      scale: 0.95,
    },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 50,
        damping: 15,
        mass: 1,
        duration: 0.6,
        opacity: {
          duration: 0.6,
          ease: 'easeInOut',
        },
        y: {
          type: 'spring',
          stiffness: 70,
          damping: 12,
          duration: 0.6,
        },
        scale: {
          duration: 0.6,
          ease: 'easeOut',
        },
      },
    },
    exit: {
      opacity: 0,
      scale: 0.95,
      y: -20,
      transition: {
        duration: 0.6,
        ease: 'easeInOut',
      },
    },
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground p-0 mt-0">
      {/* Loading Overlay During Sign Out */}
      {isSigningOut && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="flex flex-col items-center gap-4">
            <Spinner className="h-8 w-8" />
            <p className="text-white text-sm font-medium">Signing out...</p>
          </div>
        </div>
      )}

      <main className="flex-grow">
        <div className="min-h-screen w-full px-4 sm:px-6 md:px-10 py-4">
          {/* Header with How To Use, Theme Toggle & Auth - Full Width */}
          <div className="flex items-center justify-between w-full mb-6">
            {/* Left: How To Use Button */}
            <div className="flex-1 flex justify-start">
              <button
                onClick={() => setShowHowToUseDialog(true)}
                className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card hover:bg-accent transition-colors duration-200 shadow-sm"
                title="How to use"
              >
                <HelpCircle className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium">How to Use</span>
              </button>
              <button
                onClick={() => setShowHowToUseDialog(true)}
                className="sm:hidden p-3 rounded-full border border-border bg-card hover:bg-accent transition-colors duration-200 shadow-sm"
                title="How to use"
              >
                <HelpCircle className="w-5 h-5 text-primary" />
              </button>
            </div>

            {/* Center: Theme Toggle */}
            <div className="flex justify-center">
              <button
                onClick={toggleTheme}
                className="p-3 rounded-full border border-border bg-card hover:bg-accent transition-colors duration-200 shadow-sm"
              >
                {theme === 'dark' ? (
                  <Sun className="w-5 h-5 text-yellow-500" />
                ) : (
                  <Moon className="w-5 h-5 text-blue-600" />
                )}
              </button>
            </div>

            {/* Right: GitHub & Auth Button */}
            <div className="flex-1 flex justify-end items-center gap-2">
              <a
                href="https://github.com/itswijay/gpa-cal"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:block p-3 rounded-full hover:bg-accent transition-colors duration-200"
                title="Star us on GitHub & contribute!"
              >
                <Github className="w-5 h-5" />
              </a>

              {loading ? (
                <div className="w-8 h-8 rounded-full bg-muted animate-pulse" />
              ) : isAuthenticated ? (
                <UserAvatar onSignOutStart={() => setIsSigningOut(true)} />
              ) : (
                <LoginButton variant="outline" size="sm" />
              )}
            </div>
          </div>

          {/* Content Container */}
          <div className="max-w-2xl mx-auto">
            <GpaFormulaCard config={resolvedGpaConfig} />

            {/* Page Title */}
            <h1 className="text-2xl sm:text-3xl font-bold mb-6 text-center">
              GPA Summary
            </h1>

            {/* GPA Table */}
            <div className="w-full overflow-x-auto rounded-lg border border-border shadow-sm mb-6">
              <table className="min-w-full text-left bg-card text-sm sm:text-base">
                <thead>
                  <tr className="bg-muted border-b border-border">
                    <th className="font-semibold p-2 sm:p-3 min-w-[100px] sm:min-w-[200px] border">
                      Semester
                    </th>
                    <th className="font-semibold p-2 sm:p-3 min-w-[80px] sm:min-w-[120px] text-center border">
                      GPA
                    </th>
                    <th className="font-semibold p-2 sm:p-3 min-w-[60px] sm:min-w-[120px] text-center border">
                      Credits
                    </th>
                    <th className="font-semibold p-2 sm:p-3 w-[80px] sm:w-[120px] text-center border">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence mode="popLayout">
                    {semesters.map((s) => (
                      <motion.tr
                        key={s.semester}
                        variants={rowVariants}
                        initial="initial"
                        animate="animate"
                        layout
                      >
                        <td className="p-2 sm:p-4 font-mono font-medium text-sm sm:text-base text-left border truncate">
                          {s.semester}
                        </td>
                        <td className="p-2 sm:p-4 font-mono font-semibold text-sm sm:text-base text-center border">
                          {s.isDraft ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50">
                              Draft
                            </span>
                          ) : (
                            s.gpa
                          )}
                        </td>
                        <td className="p-2 sm:p-4 font-mono font-semibold text-sm sm:text-base text-center border">
                          {s.credits}
                        </td>
                        <td className="p-1 sm:p-4 text-center border">
                          <div className="flex justify-center gap-1 sm:gap-2">
                            <button
                              onClick={() => handleEditSemester(s)}
                              className={`p-1 sm:p-2 transition-colors ${
                                s.grades && Object.keys(s.grades).length > 0
                                  ? 'text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300'
                                  : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-400'
                              }`}
                              title={
                                s.grades && Object.keys(s.grades).length > 0
                                  ? 'Edit semester (grades available)'
                                  : 'Edit semester (grades will need to be re-entered)'
                              }
                            >
                              <Edit3 className="w-4 h-4 sm:w-[21px] sm:h-[21px]" />
                            </button>
                            <button
                              onClick={() => handleDeleteSemester(s.semester)}
                              className="p-1 sm:p-2 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                              title="Delete semester"
                            >
                              <Trash2 className="w-4 h-4 sm:w-[21px] sm:h-[21px]" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-evenly gap-4 sm:gap-16 mt-4 mx-2 sm:mx-8">
              <button
                onClick={handleClearData}
                className="flex-1 bg-red-600 text-sm text-white px-4 py-2 rounded hover:bg-red-700 transition text-center"
              >
                Clear All Data
              </button>

              <button
                onClick={() => navigate('/addGrades')}
                className="flex-1 bg-blue-600 text-sm text-white px-4 py-2 rounded hover:bg-blue-700 transition text-center"
              >
                + Add Semester Marks
              </button>
            </div>

            {/* View Analytics Button */}
            {!showAnalytics && (
              <div className="flex justify-center mt-6">
                <button
                  onClick={() => {
                    if (isGuest) {
                      setShowAnalyticsDialog(true)
                    } else if (isAuthenticated) {
                      const completedCount = semesters.filter((s) => !s.isDraft).length
                      if (completedCount === 0) {
                        toast.error(
                          "Please calculate and save at least one completed semester's grades first to generate GPA progress analytics.",
                          { duration: 4000 }
                        )
                        return
                      }
                      setShowAnalytics(true)
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors duration-200 shadow-sm text-sm font-medium"
                >
                  <BarChart3 className="w-4 h-4" />
                  View Analytics
                </button>
              </div>
            )}

            {/* Analytics Chart */}
            <AnimatePresence>
              {showAnalytics && semesters.length > 0 && (
                <GPAChart
                  data={semesters
                    .filter((s) => !s.isDraft)
                    .map((s) => ({
                      semester: s.semester,
                      gpa: s.gpa,
                      credits: s.credits,
                    }))}
                  shownGpa={calculateGPA()}
                  isYearWeighted={
                    resolvedGpaConfig.defaultMethod === 'year-weighted' &&
                    !!resolvedGpaConfig.yearWeightedConfig
                  }
                  classBoundaries={classBoundaries}
                  onClose={() => setShowAnalytics(false)}
                />
              )}
            </AnimatePresence>

            {/* GPA Display Section */}
            {nonDraftSemesters.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="mt-8 p-4 bg-card border border-border rounded-lg shadow-sm w-full max-w-[220px] mx-auto"
              >
                <div className="text-center">
                  <h3 className="text-sm sm:text-base font-medium text-muted-foreground mb-2">
                    {resolvedGpaConfig.defaultMethod === 'year-weighted' ? 'Final GPA (FGPA)' : 'Your GPA'}
                  </h3>
                  <div className="text-2xl sm:text-3xl font-bold text-primary">
                    <CountUp
                      end={calculateGPA()}
                      decimals={resolvedGpaConfig.defaultMethod === 'year-weighted' ? 2 : 3}
                      duration={1.5}
                    />
                  </div>
                </div>
              </motion.div>
            )}
            {nonDraftSemesters.length > 0 && classBoundaries && (
              <DegreeClassNote result={classifyGpa(calculateGPA(), classBoundaries)} />
            )}

          </div>
        </div>
      </main>

      {/* GitHub Button - Mobile only, above footer */}
      <div className="sm:hidden w-full flex justify-center py-2">
        <a
          href="https://github.com/itswijay/gpa-cal"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors duration-200"
        >
          <Github className="w-3.5 h-3.5" />
          <span>Star us on GitHub</span>
        </a>
      </div>

      <footer className="w-full text-center bg-background py-3 border-t border-border z-50">
        <div className="text-xs text-muted-foreground opacity-50">
          Developed by Toran
        </div>
      </footer>

      {/* Auth Dialogs */}
      <AnalyticsDialog
        open={showAnalyticsDialog}
        onOpenChange={setShowAnalyticsDialog}
      />

      <MigrationDialog
        open={showMigrationDialog}
        onOpenChange={(open) => {
          setShowMigrationDialog(open)
          // Closed without choosing: don't ask again until the next visit
          if (!open) markImportPromptDismissed()
        }}
        onMigrationComplete={() => {
          toast.success('Data imported successfully!')
          window.location.reload()
        }}
      />

      <HowToUseDialog
        open={showHowToUseDialog}
        onOpenChange={setShowHowToUseDialog}
      />
    </div>
  )
}

export default MainPage
