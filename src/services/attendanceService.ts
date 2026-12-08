import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AttendanceRecord, AttendanceSessionType } from '../types/library';

function sanitizeString(value: string, maxLen: number, fallback = ''): string {
  const trimmed = value.trim();
  return (trimmed || fallback).slice(0, maxLen);
}

export async function loadAttendanceLogs(user: User): Promise<AttendanceRecord[]> {
  if (!user.emailVerified) return [];

  const q = query(
    collection(db, 'attendance_logs'),
    where('uid', '==', user.uid),
    limit(40)
  );

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance_logs');
  }

  if (!snap) return [];

  const rows: AttendanceRecord[] = [];
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    rows.push({
      id: String(d.id ?? docSnap.id),
      studentName: String(d.studentName ?? 'Student'),
      rollNumber: String(d.rollNumber ?? ''),
      className: String(d.className ?? ''),
      sessionType:
        d.sessionType === 'Class Library Period' ||
        d.sessionType === 'Book Issue / Return'
          ? d.sessionType
          : 'Self Study',
      seatCode: String(d.seatCode ?? ''),
      dateKey: String(d.dateKey ?? ''),
      checkInTime: String(d.checkInTime ?? ''),
      status: d.status === 'Checked Out' ? 'Checked Out' : 'Present',
    });
  }

  return rows.sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
}

export async function createAttendanceLog(
  user: User,
  payload: {
    studentName: string;
    rollNumber: string;
    className: string;
    sessionType: AttendanceSessionType;
    seatCode: string;
    dateKey: string;
    checkInTime: string;
  }
): Promise<AttendanceRecord> {
  const logId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const record: AttendanceRecord = {
    id: logId,
    studentName: sanitizeString(payload.studentName, 80, 'Student'),
    rollNumber: sanitizeString(payload.rollNumber, 32, 'N/A'),
    className: sanitizeString(payload.className, 60, 'General'),
    sessionType: payload.sessionType,
    seatCode: sanitizeString(payload.seatCode, 16, ''),
    dateKey: sanitizeString(payload.dateKey, 10, new Date().toISOString().slice(0, 10)),
    checkInTime: sanitizeString(payload.checkInTime, 24, 'Now'),
    status: 'Present',
  };

  if (user.emailVerified) {
    try {
      await setDoc(doc(db, 'attendance_logs', logId), {
        ...record,
        uid: user.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attendance_logs/${logId}`);
    }
  }

  return record;
}

export async function checkoutAttendanceLog(user: User, logId: string): Promise<void> {
  if (!user.emailVerified) return;

  try {
    await updateDoc(doc(db, 'attendance_logs', logId), {
      status: 'Checked Out',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `attendance_logs/${logId}`);
  }
}
