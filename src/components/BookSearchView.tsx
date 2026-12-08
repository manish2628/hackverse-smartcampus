import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Globe,
  MapPin,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import type { BookSubject, LibraryBook } from '../types/library';

interface BookSearchViewProps {
  books: LibraryBook[];
  reservedBookIds: string[];
  isOnlineSynced: boolean;
  isVerifiedUser: boolean;
  onToggleReserveBook: (bookId: string) => Promise<void> | void;
  onAskAiAboutBook: (book: LibraryBook) => void;
  onOpenAuth: () => void;
}

const SUBJECTS: Array<'All Subjects' | BookSubject> = [
  'All Subjects',
  'Computer Science',
  'Mathematics',
  'Physics & Electronics',
  'Management & Economics',
  'General & Literature',
];

export const BookSearchView: React.FC<BookSearchViewProps> = ({
  books,
  reservedBookIds,
  isOnlineSynced,
  isVerifiedUser,
  onToggleReserveBook,
  onAskAiAboutBook,
  onOpenAuth,
}) => {
  const [query, setQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<'All Subjects' | BookSubject>('All Subjects');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [activeBook, setActiveBook] = useState<LibraryBook | null>(null);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredBooks = books.filter((book) => {
    const matchesSubject = selectedSubject === 'All Subjects' || book.subject === selectedSubject;
    const matchesAvailable = !onlyAvailable || book.availableCopies > 0;
    const matchesQuery =
      !normalizedQuery ||
      book.title.toLowerCase().includes(normalizedQuery) ||
      book.author.toLowerCase().includes(normalizedQuery) ||
      book.subject.toLowerCase().includes(normalizedQuery) ||
      book.keywords.some((kw) => kw.toLowerCase().includes(normalizedQuery));
    return matchesSubject && matchesAvailable && matchesQuery;
  });

  // Keep modal book state synced when reserve status changes
  const syncedActiveBook = activeBook
    ? books.find((b) => b.id === activeBook.id) ?? activeBook
    : null;

  const handleHoldClick = async (book: LibraryBook) => {
    if (busyBookId) return;
    setBusyBookId(book.id);
    setActionNotice(null);
    try {
      await onToggleReserveBook(book.id);
      const wasHeld = reservedBookIds.includes(book.id);
      if (!isVerifiedUser) {
        setActionNotice(
          wasHeld
            ? `Released local hold on "${book.title}".`
            : `Held "${book.title}" locally. Sign in with Google or verified email to reserve copies online for everyone.`
        );
      } else {
        setActionNotice(
          wasHeld
            ? `Returned online hold for "${book.title}".`
            : `Reserved "${book.title}" online! Copy count updated in Firestore.`
        );
      }
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Could not update book hold.');
    } finally {
      setBusyBookId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filter Toolbar */}
      <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Check book availability online by title, author, subject, or keyword..."
              aria-label="Search library books"
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnlyAvailable((prev) => !prev)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyAvailable
                ? 'bg-green-50 border-green-300 text-green-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {onlyAvailable ? 'Available Books Only' : 'Show Available Only'}
          </button>
        </div>

        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SUBJECTS.map((subject) => (
            <button
              key={subject}
              type="button"
              onClick={() => setSelectedSubject(subject)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedSubject === subject
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {subject}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count + Live Online Sync Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-white/85 px-4 py-2.5 rounded-lg border border-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums font-medium">
            Showing {filteredBooks.length} of {books.length} library titles
          </span>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className={`w-3.5 h-3.5 ${isOnlineSynced ? 'text-green-600' : 'text-slate-400'}`} />
            <span>{isOnlineSynced ? 'Live Firestore Catalog Sync' : 'Online Catalog'}</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {reservedBookIds.length > 0 && (
            <span className="font-medium text-blue-700 tabular-nums">
              {reservedBookIds.length} book{reservedBookIds.length === 1 ? '' : 's'} on hold
            </span>
          )}
          {!isVerifiedUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              Sign In to Hold Online
            </button>
          )}
        </div>
      </div>

      {actionNotice && (
        <div
          role="status"
          className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs sm:text-sm text-slate-700 flex items-center justify-between gap-3"
        >
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Book Catalog List / Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="bg-white/95 border border-slate-200 rounded-xl p-12 text-center">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">No matching books found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Try searching a broader keyword like &ldquo;Algorithms&rdquo;, &ldquo;Physics&rdquo;,
            or clear the subject filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedSubject('All Subjects');
              setOnlyAvailable(false);
            }}
            className="mt-4 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Reset Search Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBooks.map((book) => {
            const isReserved = reservedBookIds.includes(book.id);
            const isAvailable = book.availableCopies > 0;
            const isBusy = busyBookId === book.id;

            return (
              <article
                key={book.id}
                className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div>
                  {/* Title + Availability State */}
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      {book.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                        isAvailable ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {isAvailable ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{isAvailable ? 'Available' : 'Checked Out'}</span>
                    </span>
                  </div>

                  {/* Clean Unboxed Metadata */}
                  <p className="mt-1.5 text-xs text-slate-500">
                    <span>{book.author}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{book.subject}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{book.edition}</span>
                  </p>

                  <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {book.summary}
                  </p>
                </div>

                {/* Location & Actions Footer */}
                <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 tabular-nums flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {book.floor} · {book.rack}
                    </span>
                    <span className="text-slate-400">|</span>
                    <span>
                      {book.availableCopies} / {book.totalCopies} copies
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveBook(book)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || (!isAvailable && !isReserved)}
                      onClick={() => handleHoldClick(book)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isReserved
                          ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      {isBusy ? 'Updating...' : isReserved ? 'Release Hold' : 'Hold Copy'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Book Details Modal */}
      {syncedActiveBook && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-blue-700">{syncedActiveBook.subject}</p>
                <h3 id="book-modal-title" className="text-lg font-bold text-slate-900 mt-1">
                  {syncedActiveBook.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {syncedActiveBook.author} · {syncedActiveBook.edition}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBook(null)}
                aria-label="Close book details"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{syncedActiveBook.summary}</p>

            <dl className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <dt className="text-slate-500">Shelf Location</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {syncedActiveBook.floor} · {syncedActiveBook.rack}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Availability</dt>
                <dd
                  className={`font-semibold mt-0.5 tabular-nums ${
                    syncedActiveBook.availableCopies > 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {syncedActiveBook.availableCopies} of {syncedActiveBook.totalCopies} available
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ISBN</dt>
                <dd className="font-mono text-slate-800 mt-0.5 tabular-nums">
                  {syncedActiveBook.isbn}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Key Topics</dt>
                <dd className="text-slate-800 mt-0.5 truncate">
                  {syncedActiveBook.keywords.join(', ')}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  onAskAiAboutBook(syncedActiveBook);
                  setActiveBook(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5 text-blue-700" />
                <span>Ask AI About This Book</span>
              </button>
              <button
                type="button"
                disabled={
                  busyBookId === syncedActiveBook.id ||
                  (syncedActiveBook.availableCopies === 0 &&
                    !reservedBookIds.includes(syncedActiveBook.id))
                }
                onClick={() => handleHoldClick(syncedActiveBook)}
                className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {reservedBookIds.includes(syncedActiveBook.id) ? 'Release Hold' : 'Hold Copy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
