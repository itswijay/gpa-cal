import { getSemesterData } from '../adapters/firebase/gpaRepository'
import { planLocalDataImport, type LocalDataImportPlan } from '../domain/account/planLocalDataImport'
import type { GPAEntry } from '../data/types'

/**
 * Reads the account's semesters straight from Firestore (not from a listener that
 * may still be loading) and plans the import of the guest data on this device.
 * If the cloud data cannot be read, this throws, so nothing is imported blindly.
 */
export async function prepareLocalDataImport(
  userId: string,
  localEntries: GPAEntry[]
): Promise<LocalDataImportPlan> {
  const cloudEntries = await getSemesterData(userId)
  return planLocalDataImport(localEntries, cloudEntries)
}
