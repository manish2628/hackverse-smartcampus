import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Armchair,
  BookOpen,
  Bot,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogIn,
  Menu,
  UserCircle2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { auth } from './firebase';
import {
  loadOrCreateUserProfile,
  syncUserSeatAndBooks,
  updateStudentProfileDetails,
  type StudentProfileData,
} from './services/userProfileService';
import {
  checkoutAttendanceLog,
  createAttendanceLog,
  loadAttendanceLogs,
} from './services/attendanceService';
import {
  bookSeatOnline,
  releaseSeatOnline,
  simulateDemoActivityOnline,
  subscribeOnlineBooks,
  subscribeOnlineSeats,
  toggleBookHoldOnline,
  type OnlineLibraryBook,
  type OnlineLibrarySeat,
} from './services/onlineLibraryService';
import { INITIAL_BOOKS, INITIAL_SEATS, INITIAL_TIMETABLE } from './data/libraryData';
import type {
  AppSection,
  AttendanceRecord,
  AttendanceSessionType,
  ClassLibrarySlot,
  LibraryBook,
} from './types/library';
import { DashboardView } from './components/DashboardView';
import { SeatAvailabilityView } from './components/SeatAvailabilityView';
import { BookSearchView } from './components/BookSearchView';
import { AiAssistantView } from './components/AiAssistantView';
import { StudyHelpView } from './components/StudyHelpView';
import { AuthPanel } from './components/AuthPanel';
import { AttendanceTimetableView } from './components/AttendanceTimetableView';
import { StudentAvatar } from './components/StudentAvatar';

const STORAGE_SEAT_KEY = 'grantha_selected_seat_id';
const STORAGE_BOOKS_KEY = 'grantha_reserved_book_ids';
const STORAGE_PHOTO_PREFIX = 'grantha_student_photo_';

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  title: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Smart Library Dashboard',
    subtitle: 'Overview of books, live seating status, and your active study pass',
    icon: LayoutDashboard,
  },
  {
    id: 'seats',
    label: 'Seat Map',
    title: 'Library Seat Availability',
    subtitle: 'Online floor-by-floor seat occupancy across 3 reading zones',
    icon: Armchair,
  },
  {
    id: 'books',
    label: 'Book Search',
    title: 'Library Catalog Search',
    subtitle: 'Check textbook availability online by title, author, or subject',
    icon: BookOpen,
  },
  {
    id: 'attendance',
    label: 'Attendance',
    title: 'Attendance & Class Timetable',
    subtitle: 'Mark library check-in attendance and view weekly class library periods',
    icon: CalendarCheck,
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    title: 'Gemini AI Library Assistant',
    subtitle: 'Ask library and subject questions in English, Hindi, or Hinglish',
    icon: Bot,
  },
  {
    id: 'study',
    label: 'AI Study Help',
    title: 'AI Study Help Studio',
    subtitle: 'Generate exam short notes, MCQ quizzes, and Hinglish explanations',
    icon: GraduationCap,
  },
  {
    id: 'account',
    label: 'Account',
    title: 'Student Login & Registration',
    subtitle: 'Sign in, create a student account, and sync your library profile',
    icon: UserCircle2,
  },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<StudentProfileData | null>(null);
  const registrationMetaRef = useRef<{
    displayName: string;
    rollNumber: string;
    department: string;
  } | null>(null);

  // Local baseline state + Firestore live online overlay
  const [localSeats, setLocalSeats] = useState<OnlineLibrarySeat[]>(INITIAL_SEATS);
  const [onlineSeats, setOnlineSeats] = useState<OnlineLibrarySeat[] | null>(null);
  const [onlineBooks, setOnlineBooks] = useState<OnlineLibraryBook[] | null>(null);
  const [seatsSynced, setSeatsSynced] = useState(false);
  const [booksSynced, setBooksSynced] = useState(false);

  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_SEAT_KEY);
    } catch {
      return null;
    }
  });

  const [reservedBookIds, setReservedBookIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BOOKS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [prefilledAiPrompt, setPrefilledAiPrompt] = useState<string | null>(null);
  const [bgImageFailed, setBgImageFailed] = useState(false);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceRecord[]>(() => {
    try {
      const saved = localStorage.getItem('grantha_attendance_logs');
      return saved ? (JSON.parse(saved) as AttendanceRecord[]) : [];
    } catch {
      return [];
    }
  });
  const [timetable, setTimetable] = useState<ClassLibrarySlot[]>(() => {
    try {
      const saved = localStorage.getItem('grantha_class_timetable');
      return saved ? (JSON.parse(saved) as ClassLibrarySlot[]) : INITIAL_TIMETABLE;
    } catch {
      return INITIAL_TIMETABLE;
    }
  });
  const skipNextCloudSyncRef = useRef(false);

  // Subscribe to real-time online seats & books in Firestore (works for all online visitors!)
  useEffect(() => {
    const unsubSeats = subscribeOnlineSeats(
      (docs) => {
        if (docs) {
          setOnlineSeats(docs);
          setSeatsSynced(true);
        } else {
          setOnlineSeats(null);
          setSeatsSynced(false);
        }
      },
      () => {
        setSeatsSynced(false);
      }
    );

    const unsubBooks = subscribeOnlineBooks(
      (docs) => {
        if (docs) {
          setOnlineBooks(docs);
          setBooksSynced(true);
        } else {
          setOnlineBooks(null);
          setBooksSynced(false);
        }
      },
      () => {
        setBooksSynced(false);
      }
    );

    return () => {
      unsubSeats();
      unsubBooks();
    };
  }, []);

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (user && user.emailVerified) {
        try {
          const meta = registrationMetaRef.current;
          const loaded = await loadOrCreateUserProfile(user, {
            displayName: meta?.displayName,
            rollNumber: meta?.rollNumber,
            department: meta?.department,
            selectedSeatId,
            reservedBookIds,
          });
          registrationMetaRef.current = null;
          if (loaded) {
            setUserProfile(loaded);
            skipNextCloudSyncRef.current = true;
            setSelectedSeatId(loaded.selectedSeatId || null);
            setReservedBookIds(loaded.reservedBookIds);
          }
          const cloudLogs = await loadAttendanceLogs(user);
          if (cloudLogs.length > 0) {
            setAttendanceLogs(cloudLogs);
          }
        } catch (err) {
          console.error('Could not load student profile:', err);
        }
      } else {
        setUserProfile(null);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load saved custom student photo for current signed-in user from localStorage
  useEffect(() => {
    if (!currentUser) {
      setCustomPhotoUrl(null);
      return;
    }
    try {
      const savedPhoto = localStorage.getItem(`${STORAGE_PHOTO_PREFIX}${currentUser.uid}`);
      setCustomPhotoUrl(savedPhoto || null);
    } catch {
      setCustomPhotoUrl(null);
    }
  }, [currentUser]);

  // Persist user's seat and book holds locally and sync to Firestore when verified
  useEffect(() => {
    try {
      if (selectedSeatId) {
        localStorage.setItem(STORAGE_SEAT_KEY, selectedSeatId);
      } else {
        localStorage.removeItem(STORAGE_SEAT_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [selectedSeatId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKS_KEY, JSON.stringify(reservedBookIds));
    } catch {
      // Ignore storage errors
    }
  }, [reservedBookIds]);

  useEffect(() => {
    try {
      localStorage.setItem('grantha_attendance_logs', JSON.stringify(attendanceLogs));
    } catch {
      // Ignore storage errors
    }
  }, [attendanceLogs]);

  useEffect(() => {
    try {
      localStorage.setItem('grantha_class_timetable', JSON.stringify(timetable));
    } catch {
      // Ignore storage errors
    }
  }, [timetable]);

  useEffect(() => {
    if (!authReady || !currentUser || !currentUser.emailVerified) return;
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      void syncUserSeatAndBooks(currentUser, selectedSeatId, reservedBookIds).catch((err) => {
        console.error('Failed to sync seat/book holds:', err);
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [authReady, currentUser, selectedSeatId, reservedBookIds]);

  const isVerifiedUser = Boolean(currentUser?.emailVerified);
  const seats = onlineSeats ?? localSeats;

  // Derive active book list: if Firestore books are synced, use live counts + heldByUids; else local holds
  const booksWithHolds: LibraryBook[] = onlineBooks
    ? onlineBooks
    : INITIAL_BOOKS.map((book) => {
        const isHeld = reservedBookIds.includes(book.id);
        return {
          ...book,
          availableCopies: isHeld ? Math.max(0, book.availableCopies - 1) : book.availableCopies,
        };
      });

  // Derive effective reservedBookIds & selectedSeatId from live online docs when available for verified users
  const effectiveReservedBookIds =
    onlineBooks && isVerifiedUser && currentUser
      ? onlineBooks
          .filter((b) => b.heldByUids?.includes(currentUser.uid))
          .map((b) => b.id)
      : reservedBookIds;

  const effectiveSelectedSeatId =
    onlineSeats && isVerifiedUser && currentUser
      ? onlineSeats.find((s) => s.occupiedBy === currentUser.uid)?.id ?? selectedSeatId
      : selectedSeatId;

  const handleSelectSeat = async (seatId: string) => {
    if (isVerifiedUser && currentUser) {
      await bookSeatOnline(currentUser, seatId, effectiveSelectedSeatId);
      setSelectedSeatId(seatId);
    } else {
      setSelectedSeatId(seatId);
    }
  };

  const handleReleaseSeat = async () => {
    if (isVerifiedUser && currentUser && effectiveSelectedSeatId) {
      await releaseSeatOnline(currentUser, effectiveSelectedSeatId);
    }
    setSelectedSeatId(null);
  };

  const handleSimulateRefresh = async () => {
    if (isVerifiedUser && currentUser) {
      await simulateDemoActivityOnline(currentUser);
    } else {
      setLocalSeats((prev) =>
        prev.map((seat) => {
          if (seat.id === selectedSeatId) {
            return { ...seat, status: 'available' };
          }
          if (Math.random() < 0.28) {
            return {
              ...seat,
              status: seat.status === 'available' ? 'occupied' : 'available',
            };
          }
          return seat;
        })
      );
    }
  };

  const handleResetDemo = () => {
    setLocalSeats(INITIAL_SEATS);
    if (!isVerifiedUser) {
      setSelectedSeatId(null);
    }
  };

  const handleToggleReserveBook = async (bookId: string) => {
    if (isVerifiedUser && currentUser) {
      const outcome = await toggleBookHoldOnline(currentUser, bookId);
      setReservedBookIds((prev) =>
        outcome === 'held'
          ? prev.includes(bookId)
            ? prev
            : [...prev, bookId]
          : prev.filter((id) => id !== bookId)
      );
    } else {
      setReservedBookIds((prev) =>
        prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
      );
    }
  };

  const handleAskAiAboutBook = (book: LibraryBook) => {
    setPrefilledAiPrompt(
      `Tell me what "${book.title}" by ${book.author} covers, which college exams it helps with, and summarize its core topics in simple Hinglish.`
    );
    setActiveSection('assistant');
  };

  const handleSaveStudentProfile = async (
    displayName: string,
    rollNumber: string,
    department: string
  ) => {
    if (!currentUser) return;
    if (currentUser.emailVerified) {
      await updateStudentProfileDetails(currentUser, displayName, rollNumber, department);
    }
    setUserProfile((prev) =>
      prev
        ? { ...prev, displayName, rollNumber, department }
        : {
            uid: currentUser.uid,
            displayName,
            email: currentUser.email || '',
            rollNumber,
            department,
            selectedSeatId: effectiveSelectedSeatId || '',
            reservedBookIds: effectiveReservedBookIds,
          }
    );
  };

  const handleMarkAttendance = async (payload: {
    studentName: string;
    rollNumber: string;
    className: string;
    sessionType: AttendanceSessionType;
    seatCode: string;
  }) => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const checkInTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (currentUser && currentUser.emailVerified) {
      const created = await createAttendanceLog(currentUser, {
        ...payload,
        dateKey,
        checkInTime,
      });
      setAttendanceLogs((prev) => [created, ...prev]);
    } else {
      const localRecord: AttendanceRecord = {
        id: `att_local_${Date.now()}`,
        studentName: payload.studentName,
        rollNumber: payload.rollNumber,
        className: payload.className,
        sessionType: payload.sessionType,
        seatCode: payload.seatCode,
        dateKey,
        checkInTime,
        status: 'Present',
      };
      setAttendanceLogs((prev) => [localRecord, ...prev]);
    }
  };

  const handleCheckoutAttendance = async (logId: string) => {
    if (currentUser && currentUser.emailVerified && !logId.startsWith('att_local_')) {
      await checkoutAttendanceLog(currentUser, logId);
    }
    setAttendanceLogs((prev) =>
      prev.map((row) => (row.id === logId ? { ...row, status: 'Checked Out' } : row))
    );
  };

  const handleAddTimetableSlot = (slot: Omit<ClassLibrarySlot, 'id'>) => {
    setTimetable((prev) => [
      {
        ...slot,
        id: `tt_custom_${Date.now()}`,
      },
      ...prev,
    ]);
  };

  const handleUpdateStudentPhoto = (photoUrl: string | null, targetUid?: string) => {
    const uid = targetUid || currentUser?.uid;
    if (uid) {
      try {
        if (photoUrl) {
          localStorage.setItem(`${STORAGE_PHOTO_PREFIX}${uid}`, photoUrl);
        } else {
          localStorage.removeItem(`${STORAGE_PHOTO_PREFIX}${uid}`);
        }
      } catch {
        // Ignore storage error
      }
    }
    setCustomPhotoUrl(photoUrl);
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const selectedSeatCode = seats.find((s) => s.id === effectiveSelectedSeatId)?.code ?? null;
  const displayUserLabel =
    userProfile?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    null;
  const activeStudentPhotoUrl = customPhotoUrl ?? currentUser?.photoURL ?? null;

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen text-slate-900 flex flex-col lg:flex-row relative">
      {/* Light Green Campus Background Layer */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {!bgImageFailed ? (
          <img
            src="/src/assets/images/green_campus_background_1796720399291.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBgImageFailed(true)}
            className="w-full h-full object-cover object-center opacity-60 brightness-110 saturate-90"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-50 via-slate-50 to-sky-50" />
        )}
        <div className="absolute inset-0 bg-white/65 backdrop-blur-[2px]" />
      </div>

      {/* Desktop Left Sidebar Navigation (240px) */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white/92 backdrop-blur-md border-r border-slate-200/90 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <Library className="w-5 h-5 text-blue-700 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Grantha
          </span>
        </div>

        <nav aria-label="Primary Sidebar Navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          {currentUser ? (
            <button
              type="button"
              onClick={() => handleNavigate('account')}
              className="w-full text-left p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors flex items-center gap-2.5 cursor-pointer"
            >
              <StudentAvatar
                name={displayUserLabel}
                photoUrl={activeStudentPhotoUrl}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{displayUserLabel}</p>
                <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In / Register</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Top Header (<=15% mobile sticky cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-blue-700 shrink-0" />
          <span className="font-display text-base font-bold text-slate-900 whitespace-nowrap">
            Grantha
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!currentUser ? (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-2.5 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNavigate('account')}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 bg-slate-100 text-slate-800 text-xs font-medium rounded-md max-w-[130px] cursor-pointer"
            >
              <StudentAvatar
                name={displayUserLabel}
                photoUrl={activeStudentPhotoUrl}
                size="xs"
              />
              <span className="truncate">{displayUserLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-40 bg-slate-950/35">
          <nav
            aria-label="Mobile Navigation"
            className="bg-white border-b border-slate-200 p-3 space-y-1 shadow-lg"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0 relative z-10">
        {/* Desktop Top Workspace Header */}
        <header className="hidden lg:flex h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-8 items-center justify-between gap-8 sticky top-0 z-20">
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 truncate">{currentNav.title}</h1>
            <p className="text-xs text-slate-500 truncate">{currentNav.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() => handleNavigate('account')}
                className="inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <StudentAvatar
                  name={displayUserLabel}
                  photoUrl={activeStudentPhotoUrl}
                  size="xs"
                />
                <span>{displayUserLabel}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Register</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'dashboard' && (
                <DashboardView
                  books={booksWithHolds}
                  seats={seats}
                  selectedSeatId={effectiveSelectedSeatId}
                  reservedBookIds={effectiveReservedBookIds}
                  isOnlineSynced={seatsSynced || booksSynced}
                  studentName={displayUserLabel}
                  studentPhotoUrl={activeStudentPhotoUrl}
                  onNavigate={handleNavigate}
                  onReleaseSeat={handleReleaseSeat}
                />
              )}

              {activeSection === 'seats' && (
                <SeatAvailabilityView
                  seats={seats}
                  selectedSeatId={effectiveSelectedSeatId}
                  isOnlineSynced={seatsSynced}
                  isVerifiedUser={isVerifiedUser}
                  onSelectSeat={handleSelectSeat}
                  onReleaseSeat={handleReleaseSeat}
                  onSimulateRefresh={handleSimulateRefresh}
                  onResetDemo={handleResetDemo}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {activeSection === 'books' && (
                <BookSearchView
                  books={booksWithHolds}
                  reservedBookIds={effectiveReservedBookIds}
                  isOnlineSynced={booksSynced}
                  isVerifiedUser={isVerifiedUser}
                  onToggleReserveBook={handleToggleReserveBook}
                  onAskAiAboutBook={handleAskAiAboutBook}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {activeSection === 'attendance' && (
                <AttendanceTimetableView
                  defaultStudentName={displayUserLabel || ''}
                  defaultRollNumber={userProfile?.rollNumber || ''}
                  selectedSeatCode={selectedSeatCode}
                  isVerifiedUser={isVerifiedUser}
                  attendanceLogs={attendanceLogs}
                  timetable={timetable}
                  onMarkAttendance={handleMarkAttendance}
                  onCheckoutAttendance={handleCheckoutAttendance}
                  onAddTimetableSlot={handleAddTimetableSlot}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {activeSection === 'assistant' && (
                <AiAssistantView
                  books={booksWithHolds}
                  seats={seats}
                  prefilledPrompt={prefilledAiPrompt}
                  onConsumePrefilledPrompt={() => setPrefilledAiPrompt(null)}
                />
              )}

              {activeSection === 'study' && <StudyHelpView />}

              {activeSection === 'account' && (
                <AuthPanel
                  currentUser={currentUser}
                  authReady={authReady}
                  profile={userProfile}
                  selectedSeatCode={selectedSeatCode}
                  reservedBookCount={effectiveReservedBookIds.length}
                  studentPhotoUrl={activeStudentPhotoUrl}
                  hasCustomPhoto={Boolean(customPhotoUrl)}
                  onUpdatePhoto={handleUpdateStudentPhoto}
                  onSaveProfile={handleSaveStudentProfile}
                  onRegistrationMetadata={(meta) => {
                    registrationMetaRef.current = meta;
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Quick Sign-In / Registration Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-start justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Student Sign In and Registration"
        >
          <div className="relative w-full max-w-lg my-auto">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 z-10 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <AuthPanel
              compactModal
              currentUser={currentUser}
              authReady={authReady}
              profile={userProfile}
              selectedSeatCode={selectedSeatCode}
              reservedBookCount={effectiveReservedBookIds.length}
              studentPhotoUrl={activeStudentPhotoUrl}
              hasCustomPhoto={Boolean(customPhotoUrl)}
              onUpdatePhoto={handleUpdateStudentPhoto}
              onSaveProfile={handleSaveStudentProfile}
              onRegistrationMetadata={(meta) => {
                registrationMetaRef.current = meta;
              }}
              onAuthSuccess={() => setAuthModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
