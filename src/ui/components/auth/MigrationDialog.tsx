import { useEffect, useState } from 'react'
import { CloudUpload, Trash2, Loader2, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { useAuth } from '../../hooks/useAuth'
import {
  migrateLocalDataToFirestore,
  createUserProfile,
} from '../../../adapters/firebase/gpaRepository'
import type { GPAEntry } from '../../../data/types'
import { buildImportPreferences } from '../../../domain/account/buildImportPreferences'
import {
  selectEntriesToImport,
  type ImportChoice,
  type LocalDataImportPlan,
} from '../../../domain/account/planLocalDataImport'
import { prepareLocalDataImport } from '../../../use-cases/prepareLocalDataImport'

interface MigrationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onMigrationComplete?: () => void
}

export function MigrationDialog({
  open,
  onOpenChange,
  onMigrationComplete,
}: MigrationDialogProps) {
  const { user } = useAuth()
  const [isImporting, setIsImporting] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  // Set when the import would affect data already in the account
  const [review, setReview] = useState<LocalDataImportPlan | null>(null)

  // Start from the first step each time the dialog is opened again
  useEffect(() => {
    if (!open) setReview(null)
  }, [open])

  // Get local data
  const localData = JSON.parse(
    localStorage.getItem('gpaData') || '[]'
  ) as GPAEntry[]
  const hasLocalData = localData.length > 0

  const completeImport = async (plan: LocalDataImportPlan, choice: ImportChoice) => {
    if (!user) return

    // Create user profile first
    await createUserProfile(user.uid, {
      email: user.email || '',
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      preferences: buildImportPreferences(
        localStorage.getItem('lockedFaculty'),
        localStorage.getItem('lockedDegree')
      ),
    })

    // Write only the chosen semesters: cloud semesters are never replaced
    // unless the user picked "use this device's versions"
    await migrateLocalDataToFirestore(user.uid, selectEntriesToImport(plan, choice))

    // Clear local storage after successful migration
    localStorage.removeItem('gpaData')
    localStorage.removeItem('lockedFaculty')
    localStorage.removeItem('lockedDegree')
    localStorage.removeItem('gpaSelections')

    setReview(null)
    onOpenChange(false)
    if (onMigrationComplete) {
      onMigrationComplete()
    }
    toast.success('Data imported successfully!')
  }

  const handleImportData = async () => {
    if (!user || !hasLocalData) return

    setIsImporting(true)
    try {
      // Compare with what is already in the account before writing anything
      const plan = await prepareLocalDataImport(user.uid, localData)
      if (plan.conflicts.length > 0 || plan.degreeMismatch) {
        setReview(plan)
        return
      }
      await completeImport(plan, 'keep-cloud')
    } catch (error) {
      console.error('Migration failed:', error)
      toast.error('Failed to import data. Please try again.')
    } finally {
      setIsImporting(false)
    }
  }

  const handleReviewChoice = async (choice: ImportChoice) => {
    if (!review) return

    setIsImporting(true)
    try {
      await completeImport(review, choice)
    } catch (error) {
      console.error('Migration failed:', error)
      toast.error('Failed to import data. Please try again.')
    } finally {
      setIsImporting(false)
    }
  }

  const handleStartFresh = async () => {
    if (!user) return

    setIsClearing(true)
    try {
      // Create user profile without importing data
      await createUserProfile(user.uid, {
        email: user.email || '',
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
      })

      // Clear local storage
      localStorage.removeItem('gpaData')
      localStorage.removeItem('lockedFaculty')
      localStorage.removeItem('lockedDegree')
      onOpenChange(false)
      if (onMigrationComplete) {
        onMigrationComplete()
      }
      toast.success('Account created successfully!')
    } catch (error) {
      console.error('Failed to create profile:', error)
      toast.error('Failed to set up account. Please try again.')
    } finally {
      setIsClearing(false)
    }
  }

  if (!hasLocalData) {
    // No local data to migrate, just close
    return null
  }

  if (review) {
    const hasConflicts = review.conflicts.length > 0
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6 text-yellow-500" />
              Check Before Importing
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Your account already has data that this import would affect.
            </DialogDescription>
          </DialogHeader>

          {review.degreeMismatch && (
            <div className="mt-3 rounded-md p-3 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 text-xs sm:text-sm">
              This device has grades for <strong>{review.localDegree}</strong>, but
              your account is for <strong>{review.cloudDegree}</strong>. Importing
              puts both degrees in one account, so your overall GPA will mix them.
            </div>
          )}

          {hasConflicts && (
            <div className="mt-3 rounded-lg border bg-muted/50 p-3 sm:p-4">
              <h4 className="font-medium text-sm sm:text-base">
                Already in your account:
              </h4>
              <ul className="mt-2 space-y-1 text-xs sm:text-sm text-muted-foreground">
                {review.conflicts.map((conflict) => (
                  <li key={conflict.semester}>
                    • {conflict.semester}: account GPA{' '}
                    {Number(conflict.cloud.gpa).toFixed(2)}, this device{' '}
                    {Number(conflict.local.gpa).toFixed(2)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-2 text-[11px] sm:text-xs text-muted-foreground">
            {hasConflicts &&
              review.newEntries.length > 0 &&
              `${review.newEntries.length} new semester${review.newEntries.length !== 1 ? 's' : ''} will be added either way. `}
            The copy on this device is removed after importing.
          </p>

          <div className="mt-4 flex flex-col gap-2">
            {hasConflicts ? (
              <>
                <Button
                  onClick={() => handleReviewChoice('keep-cloud')}
                  disabled={isImporting}
                  className="w-full text-sm"
                >
                  {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Keep Account Versions
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleReviewChoice('use-device')}
                  disabled={isImporting}
                  className="w-full text-sm"
                >
                  Use This Device's Versions
                </Button>
              </>
            ) : (
              <Button
                onClick={() => handleReviewChoice('keep-cloud')}
                disabled={isImporting}
                className="w-full text-sm"
              >
                {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Import Anyway
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => setReview(null)}
              disabled={isImporting}
              className="w-full text-sm"
            >
              Go Back
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <CloudUpload className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            Import Your Data?
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            We found existing GPA data on this device. Would you like to import
            it to your account?
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 sm:mt-4 rounded-lg border bg-muted/50 p-3 sm:p-4">
          <h4 className="font-medium text-sm sm:text-base">
            Found on this device:
          </h4>
          <ul className="mt-2 space-y-1 text-xs sm:text-sm text-muted-foreground">
            <li>
              • {localData.length} semester{localData.length !== 1 ? 's' : ''}{' '}
              of GPA data
            </li>
            {localStorage.getItem('lockedFaculty') && (
              <li>• Faculty: {localStorage.getItem('lockedFaculty')}</li>
            )}
            {localStorage.getItem('lockedDegree') && (
              <li>• Degree: {localStorage.getItem('lockedDegree')}</li>
            )}
          </ul>
        </div>

        <div className="mt-4 sm:mt-6 flex flex-col gap-2">
          <Button
            onClick={handleImportData}
            disabled={isImporting || isClearing}
            className="w-full text-sm"
          >
            {isImporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <CloudUpload className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">
                  Import Data to My Account
                </span>
                <span className="sm:hidden">Import Data</span>
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={handleStartFresh}
            disabled={isImporting || isClearing}
            className="w-full text-sm"
          >
            {isClearing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Setting up...
              </>
            ) : (
              <>
                <Trash2 className="mr-2 h-4 w-4" />
                Start Fresh
              </>
            )}
          </Button>
        </div>

        <p className="mt-3 sm:mt-4 text-center text-[10px] sm:text-xs text-muted-foreground">
          Importing will sync your data to the cloud and make it accessible from
          any device.
        </p>
      </DialogContent>
    </Dialog>
  )
}
