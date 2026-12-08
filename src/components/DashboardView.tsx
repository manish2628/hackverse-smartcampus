import React, { useState } from 'react';
import {
  Armchair,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Globe,
  GraduationCap,
  Info,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { AppSection, LibraryBook, LibrarySeat } from '../types/library';
import { StudentAvatar } from './StudentAvatar';

interface DashboardViewProps {
  books: LibraryBook[];
  seats: LibrarySeat[];
  selectedSeatId: string | null;
  reservedBookIds: string[];
  isOnlineSynced: boolean;
  studentName?: string | null;
  studentPhotoUrl?: string | null;
  onNavigate: (section: AppSection) => void;
  onReleaseSeat: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  books,
  seats,
  selectedSeatId,
  reservedBookIds,
  isOnlineSynced,
  studentName = null,
  studentPhotoUrl = null,
  onNavigate,
  onReleaseSeat,
}) => {
  const [heroImageFailed, setHeroImageFailed] = useState(false);
  const [quickBookQuery, setQuickBookQuery] = useState('');

  const totalBookCopies = books.reduce((sum, b) => sum + b.totalCopies, 0);
  const availableBookCopies = books.reduce((sum, b) => sum + b.availableCopies, 0);
  const totalSeats = seats.length;
  const availableSeats = seats.filter((s) => s.status === 'available').length;
  const occupiedSeats = totalSeats - availableSeats;
  const occupancyPercent = Math.round((occupiedSeats / totalSeats) * 100);

  const selectedSeat = seats.find((s) => s.id === selectedSeatId) ?? null;
  const reservedBooks = books.filter((b) => reservedBookIds.includes(b.id));

  // Floor summary statistics
  const floors = ['Floor 1', 'Floor 2', 'Floor 3'].map((floorName) => {
    const floorSeats = seats.filter((s) => s.floor === floorName);
    const free = floorSeats.filter((s) => s.status === 'available').length;
    const total = floorSeats.length;
    const zone = floorSeats[0]?.zone || '';
    return { floorName, zone, free, occupied: total - free, total };
  });

  const normalizedQuick = quickBookQuery.trim().toLowerCase();
  const quickMatches = normalizedQuick
    ? books
        .filter(
          (b) =>
            b.title.toLowerCase().includes(normalizedQuick) ||
            b.author.toLowerCase().includes(normalizedQuick) ||
            b.subject.toLowerCase().includes(normalizedQuick) ||
            b.keywords.some((k) => k.toLowerCase().includes(normalizedQuick))
        )
        .slice(0, 4)
    : books.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Hero Split Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-700">
              <span>College Smart Library &amp; Study Companion</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-green-700">
                <Globe className="w-3.5 h-3.5" />
                <span>{isOnlineSynced ? 'Live Online Cloud Sync' : 'Online Availability Check'}</span>
              </span>
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Check books and seats online before you walk into the library.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Grantha lets you check live book copies, floor-by-floor seat availability, reserve
              your study spot, and get bilingual English, Hindi &amp; Hinglish AI study help from
              anywhere.
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('books')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Check Books Online</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seats')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Armchair className="w-4 h-4" />
              <span>Check Seats Online</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4 text-blue-700" />
              <span>Ask Gemini AI</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[220px] relative">
          {!heroImageFailed ? (
            <img
              src="/src/assets/images/hero_campus_library_1796718624967.jpg"
              alt="Modern sunlit college smart library reading room with oak study tables and bookshelves"
              referrerPolicy="no-referrer"
              onError={() => setHeroImageFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[220px] bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200 flex flex-col items-center justify-center p-6 text-center">
              <BookOpen className="w-10 h-10 text-blue-700 mb-3" />
              <p className="text-sm font-semibold text-slate-800">Central Academic Reading Hall</p>
              <p className="text-xs text-slate-500 mt-1">3 Floors · Quiet &amp; Group Study Zones</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4">
            <p className="text-xs font-medium text-slate-200">
              Central Campus Library · Open 08:00 AM – 10:00 PM
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Library overview statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Books in Catalog</span>
            <BookOpen className="w-4 h-4 text-blue-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 tabular-nums">{totalBookCopies}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {books.length} titles · {availableBookCopies} copies available now
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Available Seats</span>
            <CheckCircle2 className="w-4 h-4 text-green-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-green-700 tabular-nums">{availableSeats}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Out of {totalSeats} total reading seats
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Occupied Seats</span>
            <UserCheck className="w-4 h-4 text-red-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-red-700 tabular-nums">{occupiedSeats}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {occupancyPercent}% current hall occupancy
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Your Study Pass</span>
            <GraduationCap className="w-4 h-4 text-blue-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 tabular-nums">
            {selectedSeat ? selectedSeat.code : 'No Seat'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {reservedBooks.length} {reservedBooks.length === 1 ? 'book' : 'books'} on hold
          </p>
        </div>
      </section>

      {/* Instant Online Book & Seat Quick-Check Panel */}
      <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Quick Online Book Availability Check
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Type any book name, author, or subject to immediately verify if copies are on the shelf
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('books')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Full Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickBookQuery}
            onChange={(e) => setQuickBookQuery(e.target.value)}
            placeholder="Check online: e.g. Algorithms, Operating System, DBMS, Grewal, Physics..."
            aria-label="Quick online book availability check"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        {quickMatches.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No matching book found for &ldquo;{quickBookQuery}&rdquo;. Try another keyword or open
            the full catalog.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {quickMatches.map((book) => {
              const isAvail = book.availableCopies > 0;
              return (
                <div
                  key={book.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{book.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {book.author} · {book.floor} · {book.rack}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                        isAvail ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {isAvail ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isAvail
                          ? `Available (${book.availableCopies}/${book.totalCopies} copies)`
                          : `Not Available (0/${book.totalCopies} copies)`}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Simulated Data Transparency Notice */}
      <div className="bg-blue-50/85 backdrop-blur-sm border border-blue-200 rounded-xl px-4 py-3.5 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          <span className="font-semibold text-slate-900">Online Sync &amp; Demo Mode: </span>
          Seat availability and book copy counts sync online via Firestore when signed-in students
          reserve seats or hold books. Initial baseline occupancy is simulated demo data and does
          not reflect physical hardware seat sensors.
        </div>
      </div>

      {/* Floor Breakdown + Your Active Holds */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Floor Seat Breakdown */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Floor-by-Floor Seat Status</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Check which reading zone has empty seats right now
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seats')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Seat Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 mt-2">
            {floors.map((item) => {
              const pct = Math.round((item.free / item.total) * 100);
              return (
                <div key={item.floorName} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.floorName}</p>
                    <p className="text-xs text-slate-500">{item.zone}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-right text-xs tabular-nums min-w-[115px]">
                      <span className="font-semibold text-green-700">{item.free} free</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-600">{item.total} total</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Study Selection + AI Quick Shortcuts */}
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Your Current Library Session</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quick overview of your selected seat and reserved books
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StudentAvatar
                  name={studentName || 'Student'}
                  photoUrl={studentPhotoUrl}
                  size="sm"
                />
                {studentName && (
                  <span className="hidden sm:inline text-xs font-semibold text-slate-700 max-w-[110px] truncate">
                    {studentName}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {selectedSeat ? (
                <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 tabular-nums">
                        Seat {selectedSeat.code} Selected
                      </p>
                      <p className="text-xs text-slate-600">
                        {selectedSeat.floor} · {selectedSeat.zone}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onReleaseSeat}
                    className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Release
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">No seat selected yet</p>
                    <p className="text-xs text-slate-500">Pick any green seat on the floor map</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('seats')}
                    className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Choose Seat
                  </button>
                </div>
              )}

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-800">
                    Books on Hold ({reservedBooks.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('books')}
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    Browse Catalog
                  </button>
                </div>
                {reservedBooks.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {reservedBooks.map((book) => (
                      <li key={book.id} className="text-xs text-slate-600 flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-slate-800">{book.title}</span>
                        <span className="text-slate-500 whitespace-nowrap shrink-0">{book.rack}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Reserve any available textbook from Book Search to track it here.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-700 shrink-0" />
              <p className="text-xs text-slate-600">
                Need quick notes, MCQs, or Hinglish explanations?
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Study Help
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
