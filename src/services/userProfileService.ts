import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface StudentProfileData {
  uid: string;
  displayName: string;
  email: string;
  rollNumber: string;
  department: string;
  selectedSeatId: string;
  reservedBookIds: string[];
}

// Enforce firebase-blueprint.json length & list bounds before sending to Firestore
function sanitizeString(value: string | null | undefined, maxLen: number, fallback = ''): string {
  const trimmed = (value ?? fallback).trim();
  return trimmed.slice(0, maxLen);
}

function sanitizeBookIds(ids: string[]): string[] {
  return ids
    .map((id) => sanitizeString(id, 32))
    .filter((id) => id.length > 0 && /^[a-zA-Z0-9_-]+$/.test(id))
    .slice(0, 10);
}

export async function loadOrCreateUserProfile(
  user: User,
  defaults?: {
    displayName?: string;
    rollNumber?: string;
    department?: string;
    selectedSeatId?: string | null;
    reservedBookIds?: string[];
  }
): Promise<StudentProfileData | null> {
  // Firestore security rules mandate verified email for reads and writes
  if (!user.emailVerified) {
    return null;
  }

  const userDocPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  if (existingSnap && existingSnap.exists()) {
    const data = existingSnap.data();
    return {
      uid: String(data.uid ?? user.uid),
      displayName: String(data.displayName ?? user.displayName ?? 'Student'),
      email: String(data.email ?? user.email ?? ''),
      rollNumber: String(data.rollNumber ?? ''),
      department: String(data.department ?? ''),
      selectedSeatId: String(data.selectedSeatId ?? ''),
      reservedBookIds: Array.isArray(data.reservedBookIds)
        ? data.reservedBookIds.map(String)
        : [],
    };
  }

  const safeName = sanitizeString(
    defaults?.displayName || user.displayName || user.email?.split('@')[0],
    80,
    'Student'
  );
  const safeEmail = sanitizeString(user.email, 120, 'student@college.edu');
  const safeRoll = sanitizeString(defaults?.rollNumber, 32, '');
  const safeDept = sanitizeString(defaults?.department, 60, '');
  const safeSeat = sanitizeString(defaults?.selectedSeatId, 32, '');
  const safeBooks = sanitizeBookIds(defaults?.reservedBookIds ?? []);

  try {
    await setDoc(userRef, {
      uid: user.uid,
      displayName: safeName,
      email: safeEmail,
      rollNumber: safeRoll,
      department: safeDept,
      selectedSeatId: safeSeat,
      reservedBookIds: safeBooks,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userDocPath);
  }

  return {
    uid: user.uid,
    displayName: safeName,
    email: safeEmail,
    rollNumber: safeRoll,
    department: safeDept,
    selectedSeatId: safeSeat,
    reservedBookIds: safeBooks,
  };
}

export async function syncUserSeatAndBooks(
  user: User,
  selectedSeatId: string | null,
  reservedBookIds: string[]
): Promise<void> {
  if (!user.emailVerified) return;

  const userDocPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    await updateDoc(userRef, {
      selectedSeatId: sanitizeString(selectedSeatId, 32, ''),
      reservedBookIds: sanitizeBookIds(reservedBookIds),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userDocPath);
  }
}

export async function updateStudentProfileDetails(
  user: User,
  displayName: string,
  rollNumber: string,
  department: string
): Promise<void> {
  if (!user.emailVerified) return;

  const userDocPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    await updateDoc(userRef, {
      displayName: sanitizeString(displayName, 80, 'Student'),
      rollNumber: sanitizeString(rollNumber, 32, ''),
      department: sanitizeString(department, 60, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userDocPath);
  }
}
