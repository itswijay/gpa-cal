import type { GPAEntry } from '../../data/types'

/**
 * Reads the guest semesters saved in this browser's localStorage.
 * Returns an empty list when nothing is saved or the saved value is unreadable,
 * so a corrupted value can never crash the page.
 */
export function readLocalGpaData(): GPAEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem('gpaData') || '[]')
    return Array.isArray(parsed) ? (parsed as GPAEntry[]) : []
  } catch (error) {
    console.error('Failed to read local GPA data:', error)
    return []
  }
}

/**
 * Saves a semester entry locally in the browser's localStorage.
 * Handles reading the existing array, filtering duplicate semester entries,
 * appending the new entry, and writing the serialized JSON back to localStorage.
 */
export function saveSemesterDataLocally(entry: GPAEntry): void {
  const existingData = JSON.parse(
    localStorage.getItem('gpaData') || '[]'
  ) as GPAEntry[]
  
  const updatedData = [
    ...existingData.filter((item) => item.semester !== entry.semester),
    entry,
  ]
  
  localStorage.setItem('gpaData', JSON.stringify(updatedData))
}
