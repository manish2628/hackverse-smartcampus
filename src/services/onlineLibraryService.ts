import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_BOOKS, INITIAL_SEATS } from '../data/libraryData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { LibraryBook, LibrarySeat } from '../types/library';

export interface OnlineLibrarySeat extends LibrarySeat {
  occupiedBy?: string;
}

export interface OnlineLibraryBook extends LibraryBook {
  heldByUids?: string[];
}

export function subscribeOnlineSeats(
  onUpdate: (seats: OnlineLibrarySeat[] | null) => void,
  onError: (message: string) => void
): () => void {
  const q = query(
    collection(db, 'library_seats'),
    where('isPublic', '==', true),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(null);
        return;
      }

      const byId = new Map<string, OnlineLibrarySeat>();
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        byId.set(docSnap.id, {
          id: String(d.id ?? docSnap.id),
          code: String(d.code ?? ''),
          floor: String(d.floor ?? ''),
          zone: String(d.zone ?? ''),
          status: d.status === 'occupied' ? 'occupied' : 'available',
          hasPowerOutlet: Boolean(d.hasPowerOutlet),
          nearWindow: Boolean(d.nearWindow),
          occupiedBy: String(d.occupiedBy ?? ''),
        });
      }

      const merged = INITIAL_SEATS.map((base) => byId.get(base.id) ?? base);
      onUpdate(merged);
    },
    (error) => {
      console.error('Online seats listener error:', error);
      onError('Could not connect to live seat updates. Showing baseline seat data.');
    }
  );
}

export function subscribeOnlineBooks(
  onUpdate: (books: OnlineLibraryBook[] | null) => void,
  onError: (message: string) => void
): () => void {
  const q = query(
    collection(db, 'library_books'),
    where('isPublic', '==', true),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(null);
        return;
      }

      const byId = new Map<string, OnlineLibraryBook>();
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const base = INITIAL_BOOKS.find((b) => b.id === docSnap.id);
        if (!base) continue;

        byId.set(docSnap.id, {
          ...base,
          totalCopies:
            typeof d.totalCopies === 'number' ? d.totalCopies : base.totalCopies,
          availableCopies:
            typeof d.availableCopies === 'number' ? d.availableCopies : base.availableCopies,
          heldByUids: Array.isArray(d.heldByUids) ? d.heldByUids.map(String) : [],
        });
      }

      const merged = INITIAL_BOOKS.map((base) => byId.get(base.id) ?? base);
      onUpdate(merged);
    },
    (error) => {
      console.error('Online books listener error:', error);
      onError('Could not connect to live book catalog. Showing baseline catalog.');
    }
  );
}

export async function ensureLibrarySeeded(user: User): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Please verify your email or sign in with Google to update online library availability.');
  }

  const seedRef = doc(db, 'metadata', 'library_seed');
  let seedSnap;
  try {
    seedSnap = await getDoc(seedRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'metadata/library_seed');
  }

  if (seedSnap && seedSnap.exists()) {
    return;
  }

  const batch = writeBatch(db);

  batch.set(seedRef, {
    seededBy: user.uid,
    seededAt: serverTimestamp(),
  });

  for (const seat of INITIAL_SEATS) {
    batch.set(doc(db, 'library_seats', seat.id), {
      id: seat.id,
      code: seat.code,
      floor: seat.floor,
      zone: seat.zone,
      status: seat.status,
      hasPowerOutlet: seat.hasPowerOutlet,
      nearWindow: seat.nearWindow,
      occupiedBy: seat.status === 'occupied' ? 'demo' : '',
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const book of INITIAL_BOOKS) {
    batch.set(doc(db, 'library_books', book.id), {
      id: book.id,
      title: book.title,
      author: book.author,
      subject: book.subject,
      edition: book.edition,
      isbn: book.isbn,
      rack: book.rack,
      floor: book.floor,
      totalCopies: book.totalCopies,
      availableCopies: book.availableCopies,
      summary: book.summary,
      keywords: book.keywords.slice(0, 10),
      heldByUids: [],
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'library_seed_batch');
  }
}

export async function bookSeatOnline(
  user: User,
  seatId: string,
  previousSeatId: string | null
): Promise<void> {
  await ensureLibrarySeeded(user);

  const seatRef = doc(db, 'library_seats', seatId);
  const prevRef =
    previousSeatId && previousSeatId !== seatId
      ? doc(db, 'library_seats', previousSeatId)
      : null;

  try {
    await runTransaction(db, async (tx) => {
      const targetSnap = await tx.get(seatRef);
      if (!targetSnap.exists()) {
        throw new Error('Seat not found in online library.');
      }

      const targetData = targetSnap.data();
      if (targetData.status === 'occupied' && targetData.occupiedBy !== user.uid) {
        throw new Error('This seat was just reserved by another student online.');
      }

      if (prevRef) {
        const prevSnap = await tx.get(prevRef);
        if (prevSnap.exists() && prevSnap.data().occupiedBy === user.uid) {
          tx.update(prevRef, {
            status: 'available',
            occupiedBy: '',
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(seatRef, {
        status: 'occupied',
        occupiedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('reserved by another')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `library_seats/${seatId}`);
  }
}

export async function releaseSeatOnline(user: User, seatId: string): Promise<void> {
  await ensureLibrarySeeded(user);
  const seatRef = doc(db, 'library_seats', seatId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(seatRef);
      if (!snap.exists()) return;
      if (snap.data().occupiedBy === user.uid) {
        tx.update(seatRef, {
          status: 'available',
          occupiedBy: '',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `library_seats/${seatId}`);
  }
}

export async function toggleBookHoldOnline(
  user: User,
  bookId: string
): Promise<'held' | 'released'> {
  await ensureLibrarySeeded(user);
  const bookRef = doc(db, 'library_books', bookId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookRef);
      if (!snap.exists()) {
        throw new Error('Book not found in online catalog.');
      }

      const data = snap.data();
      const heldByUids: string[] = Array.isArray(data.heldByUids)
        ? data.heldByUids.map(String)
        : [];
      const availableCopies = Number(data.availableCopies ?? 0);
      const isCurrentlyHeld = heldByUids.includes(user.uid);

      if (isCurrentlyHeld) {
        tx.update(bookRef, {
          availableCopies: availableCopies + 1,
          heldByUids: heldByUids.filter((id) => id !== user.uid),
          updatedAt: serverTimestamp(),
        });
        return 'released';
      }

      if (availableCopies <= 0) {
        throw new Error('All copies of this book are currently checked out.');
      }

      if (heldByUids.length >= 10) {
        throw new Error('Maximum online holds reached for this title.');
      }

      tx.update(bookRef, {
        availableCopies: availableCopies - 1,
        heldByUids: [...heldByUids, user.uid],
        updatedAt: serverTimestamp(),
      });
      return 'held';
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('checked out') || error.message.includes('Maximum online holds'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `library_books/${bookId}`);
  }
}

export async function simulateDemoActivityOnline(user: User): Promise<void> {
  await ensureLibrarySeeded(user);

  const q = query(
    collection(db, 'library_seats'),
    where('isPublic', '==', true),
    limit(50)
  );

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'library_seats');
  }

  if (!snap) return;

  const batch = writeBatch(db);
  let changes = 0;

  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const occupiedBy = String(d.occupiedBy ?? '');
    // Only toggle unowned/demo seats so real student bookings are never overwritten
    if ((occupiedBy === '' || occupiedBy === 'demo') && Math.random() < 0.25) {
      const nextStatus = d.status === 'available' ? 'occupied' : 'available';
      batch.update(docSnap.ref, {
        status: nextStatus,
        occupiedBy: nextStatus === 'occupied' ? 'demo' : '',
        updatedAt: serverTimestamp(),
      });
      changes++;
    }
  }

  if (changes > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'library_seats_simulate');
    }
  }
}
