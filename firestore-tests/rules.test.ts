import { readFileSync } from 'node:fs'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore'

// Runs against the Firestore emulator only (npm run test:rules). RULES_FILE picks
// which rules to load, so the same tests can show the holes in older rules.
const RULES_FILE = process.env.RULES_FILE || 'firestore.rules'

let env: RulesTestEnvironment

const asUser = (uid: string) => env.authenticatedContext(uid).firestore()
const asGuest = () => env.unauthenticatedContext().firestore()
const asAdmin = () => asUser('admin1')

const pendingSuggestion = (suggestedBy: string) => ({
  id: 's1',
  suggestedBy,
  suggestedByEmail: `${suggestedBy}@example.com`,
  degreeName: 'Data Science',
  status: 'pending',
})

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-gpa-cal',
    firestore: { rules: readFileSync(RULES_FILE, 'utf8'), host: '127.0.0.1', port: 8085 },
  })
})

afterAll(async () => {
  await env?.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
  // Seed data with rules turned off
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users/admin1'), { email: 'admin@example.com', role: 'admin' })
    await setDoc(doc(db, 'users/alice'), { email: 'alice@example.com', role: 'user' })
    await setDoc(doc(db, 'users/bob'), { email: 'bob@example.com', role: 'user' })
    await setDoc(doc(db, 'users/bob/customDegree/default'), { degreeName: 'Bob Degree' })
    await setDoc(doc(db, 'curriculaSuggestions/bobs'), { ...pendingSuggestion('bob'), id: 'bobs' })
    await setDoc(doc(db, 'curriculaSuggestions/alices'), { ...pendingSuggestion('alice'), id: 'alices' })
    await setDoc(doc(db, 'globalCurricula/TU'), { name: 'Test University', faculties: {} })
  })
})

describe('user profiles', () => {
  it('a new user can create their own profile as a normal user', async () => {
    await assertSucceeds(setDoc(doc(asUser('carol'), 'users/carol'), { email: 'c@example.com', role: 'user' }, { merge: true }))
  })

  it('a new user cannot create their own profile as an admin', async () => {
    await assertFails(setDoc(doc(asUser('carol'), 'users/carol'), { email: 'c@example.com', role: 'admin' }))
  })

  it('a user cannot make themselves an admin', async () => {
    await assertFails(updateDoc(doc(asUser('alice'), 'users/alice'), { role: 'admin' }))
    await assertFails(setDoc(doc(asUser('alice'), 'users/alice'), { role: 'admin' }, { merge: true }))
  })

  it('a user can still update the rest of their own profile', async () => {
    await assertSucceeds(setDoc(doc(asUser('alice'), 'users/alice'), { targetGPA: 3.7, preferences: { faculty: 'Computing' } }, { merge: true }))
  })

  it('a user cannot read another user profile, an admin can', async () => {
    await assertFails(getDoc(doc(asUser('alice'), 'users/bob')))
    await assertSucceeds(getDoc(doc(asAdmin(), 'users/bob')))
  })

  it('a user can only use their own semesters', async () => {
    await assertSucceeds(setDoc(doc(asUser('alice'), 'users/alice/semesters/semester_1'), { gpa: 3.5 }))
    await assertFails(setDoc(doc(asUser('alice'), 'users/bob/semesters/semester_1'), { gpa: 0 }))
  })
})

describe('custom degrees', () => {
  it('a user can manage their own custom degree but not someone else', async () => {
    await assertSucceeds(setDoc(doc(asUser('alice'), 'users/alice/customDegree/default'), { degreeName: 'Mine' }))
    await assertFails(setDoc(doc(asUser('alice'), 'users/bob/customDegree/default'), { degreeName: 'Hacked' }))
  })

  it('an admin can update a user custom degree status', async () => {
    await assertSucceeds(setDoc(doc(asAdmin(), 'users/bob/customDegree/default'), { suggestionStatus: 'approved' }, { merge: true }))
  })
})

describe('curriculum suggestions', () => {
  it('a user can file a pending suggestion in their own name', async () => {
    await assertSucceeds(setDoc(doc(asUser('alice'), 'curriculaSuggestions/new1'), pendingSuggestion('alice')))
    await assertSucceeds(
      setDoc(doc(asUser('alice'), 'curriculaSuggestions/new2'), { ...pendingSuggestion('alice'), status: 'delete_pending' })
    )
  })

  it('a user cannot file a suggestion in someone else name', async () => {
    await assertFails(setDoc(doc(asUser('alice'), 'curriculaSuggestions/new1'), pendingSuggestion('bob')))
  })

  it('a user cannot file or mark a suggestion as approved', async () => {
    await assertFails(setDoc(doc(asUser('alice'), 'curriculaSuggestions/new1'), { ...pendingSuggestion('alice'), status: 'approved' }))
    await assertFails(updateDoc(doc(asUser('alice'), 'curriculaSuggestions/alices'), { status: 'approved' }))
  })

  it('a user can resubmit their own suggestion', async () => {
    await assertSucceeds(setDoc(doc(asUser('alice'), 'curriculaSuggestions/alices'), { ...pendingSuggestion('alice'), degreeName: 'Updated' }))
  })

  it('a user cannot read, change or delete someone else suggestion', async () => {
    await assertFails(getDoc(doc(asUser('alice'), 'curriculaSuggestions/bobs')))
    await assertFails(getDocs(collection(asUser('alice'), 'curriculaSuggestions')))
    await assertFails(setDoc(doc(asUser('alice'), 'curriculaSuggestions/bobs'), pendingSuggestion('alice')))
    await assertFails(deleteDoc(doc(asUser('alice'), 'curriculaSuggestions/bobs')))
  })

  it('a user can read and delete their own suggestion', async () => {
    await assertSucceeds(getDoc(doc(asUser('alice'), 'curriculaSuggestions/alices')))
    await assertSucceeds(deleteDoc(doc(asUser('alice'), 'curriculaSuggestions/alices')))
  })

  it('an admin can list, approve and delete suggestions', async () => {
    await assertSucceeds(getDocs(collection(asAdmin(), 'curriculaSuggestions')))
    await assertSucceeds(setDoc(doc(asAdmin(), 'curriculaSuggestions/bobs'), { status: 'approved' }, { merge: true }))
    await assertSucceeds(deleteDoc(doc(asAdmin(), 'curriculaSuggestions/alices')))
  })
})

describe('public curricula', () => {
  it('anyone can read, only admins can change', async () => {
    await assertSucceeds(getDoc(doc(asGuest(), 'globalCurricula/TU')))
    await assertFails(setDoc(doc(asUser('alice'), 'globalCurricula/TU'), { name: 'Hacked' }))
    await assertSucceeds(setDoc(doc(asAdmin(), 'globalCurricula/TU'), { name: 'Test University' }, { merge: true }))
  })
})
