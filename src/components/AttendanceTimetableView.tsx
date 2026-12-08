import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LogOut,
  MapPin,
  Plus,
  UserCheck,
} from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceSessionType,
  ClassLibrarySlot,
  Weekday,
} from '../types/library';

interface AttendanceTimetableViewProps {
  defaultStudentName: string;
  defaultRollNumber: string;
  selectedSeatCode: string | null;
  isVerifiedUser: boolean;
  attendanceLogs: AttendanceRecord[];
  timetable: ClassLibrarySlot[];
  onMarkAttendance: (payload: {
    studentName: string;
    rollNumber: string;
    className: string;
    sessionType: AttendanceSessionType;
    seatCode: string;
  }) => Promise<void>;
  onCheckoutAttendance: (logId: string) => Promise<void>;
  onAddTimetableSlot: (slot: Omit<ClassLibrarySlot, 'id'>) => void;
  onOpenAuth: () => void;
}

const WEEKDAYS: Weekday[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SESSION_TYPES: AttendanceSessionType[] = [
  'Class Library Period',
  'Self Study',
  'Book Issue / Return',
];

function getTodayWeekday(): Weekday | 'Sunday' {
  const dayIndex = new Date().getDay();
  const map: Record<number, Weekday | 'Sunday'> = {
    0: 'Sunday',
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
  };
  return map[dayIndex] ?? 'Monday';
}

export const AttendanceTimetableView: React.FC<AttendanceTimetableViewProps> = ({
  defaultStudentName,
  defaultRollNumber,
  selectedSeatCode,
  isVerifiedUser,
  attendanceLogs,
  timetable,
  onMarkAttendance,
  onCheckoutAttendance,
  onAddTimetableSlot,
  onOpenAuth,
}) => {
  const todayDay = getTodayWeekday();
  const todayDateKey = new Date().toISOString().slice(0, 10);

  // Attendance form state
  const [studentName, setStudentName] = useState(defaultStudentName);
  const [rollNumber, setRollNumber] = useState(defaultRollNumber);
  const [className, setClassName] = useState('B.Tech CSE · Sem 4 (Sec A)');
  const [sessionType, setSessionType] = useState<AttendanceSessionType>('Class Library Period');
  const [submittingAttendance, setSubmittingAttendance] = useState(false);
  const [attendanceNotice, setAttendanceNotice] = useState<string | null>(null);

  // Timetable filters & add-slot state
  const [dayFilter, setDayFilter] = useState<'All Days' | Weekday>('All Days');
  const [classSearch, setClassSearch] = useState('');
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [newDay, setNewDay] = useState<Weekday>(todayDay === 'Sunday' ? 'Monday' : todayDay);
  const [newTime, setNewTime] = useState('04:00 PM – 05:00 PM');
  const [newClass, setNewClass] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newZone, setNewZone] = useState('Floor 2 · Tech & Coding Zone');
  const [newFaculty, setNewFaculty] = useState('');

  const todayLogs = attendanceLogs.filter((log) => log.dateKey === todayDateKey);
  const activePresentCount = todayLogs.filter((log) => log.status === 'Present').length;
  const todaysClasses =
    todayDay === 'Sunday' ? [] : timetable.filter((slot) => slot.day === todayDay);

  const filteredTimetable = timetable.filter((slot) => {
    const matchesDay = dayFilter === 'All Days' || slot.day === dayFilter;
    const q = classSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      slot.className.toLowerCase().includes(q) ||
      slot.department.toLowerCase().includes(q) ||
      slot.subjectFocus.toLowerCase().includes(q) ||
      slot.facultyName.toLowerCase().includes(q);
    return matchesDay && matchesQuery;
  });

  const handleSubmitAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !rollNumber.trim() || !className.trim()) {
      setAttendanceNotice('Kripya Student Name, Roll Number, aur Class teeno bharein.');
      return;
    }

    setSubmittingAttendance(true);
    setAttendanceNotice(null);
    try {
      await onMarkAttendance({
        studentName: studentName.trim(),
        rollNumber: rollNumber.trim(),
        className: className.trim(),
        sessionType,
        seatCode: selectedSeatCode || 'Walk-in',
      });
      setAttendanceNotice(
        `Attendance marked as Present for ${studentName.trim()} (${className.trim()})!`
      );
    } catch (err) {
      setAttendanceNotice(err instanceof Error ? err.message : 'Could not mark attendance.');
    } finally {
      setSubmittingAttendance(false);
    }
  };

  const handleQuickClassCheckIn = (slot: ClassLibrarySlot) => {
    setClassName(slot.className);
    setSessionType('Class Library Period');
    setAttendanceNotice(
      `Selected "${slot.className}" (${slot.day} · ${slot.timeRange}). Verify details above and click Mark Attendance!`
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.trim() || !newSubject.trim()) return;
    onAddTimetableSlot({
      day: newDay,
      timeRange: newTime.trim() || '11:00 AM – 12:00 PM',
      className: newClass.trim(),
      department: 'Custom Schedule',
      subjectFocus: newSubject.trim(),
      zone: newZone,
      facultyName: newFaculty.trim() || 'Library Faculty',
    });
    setNewClass('');
    setNewSubject('');
    setNewFaculty('');
    setShowAddSlot(false);
  };

  return (
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Check-Ins</span>
            <ClipboardCheck className="w-4 h-4 text-blue-700" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900 tabular-nums">
            {todayLogs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {activePresentCount} currently Present · {todayDateKey}
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Class Library Periods Today</span>
            <CalendarClock className="w-4 h-4 text-green-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-green-700 tabular-nums">
            {todaysClasses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {todayDay === 'Sunday' ? 'Sunday · Open Self-Study Only' : `${todayDay} Schedule`}
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Seat &amp; Sync Status</span>
            <UserCheck className="w-4 h-4 text-blue-700" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
            {selectedSeatCode ? `Seat ${selectedSeatCode}` : 'Walk-in'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isVerifiedUser ? 'Synced to Firestore account' : 'Local check-in mode'}
          </p>
        </div>
      </section>

      {/* Section 1: Library & Class Attendance Check-In */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Mark Library Attendance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log entry for a scheduled Class Library Period or Self Study
              </p>
            </div>
            {!isVerifiedUser && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In to Sync
              </button>
            )}
          </div>

          {attendanceNotice && (
            <div
              role="status"
              className="bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 text-xs text-blue-950"
            >
              {attendanceNotice}
            </div>
          )}

          <form onSubmit={handleSubmitAttendance} className="space-y-3.5">
            <div>
              <label htmlFor="att-name" className="block text-xs font-medium text-slate-600 mb-1">
                Student Name
              </label>
              <input
                id="att-name"
                type="text"
                required
                maxLength={80}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="att-roll" className="block text-xs font-medium text-slate-600 mb-1">
                  Roll Number
                </label>
                <input
                  id="att-roll"
                  type="text"
                  required
                  maxLength={32}
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 24CSE042"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="att-type" className="block text-xs font-medium text-slate-600 mb-1">
                  Visit Purpose
                </label>
                <select
                  id="att-type"
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value as AttendanceSessionType)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {SESSION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="att-class" className="block text-xs font-medium text-slate-600 mb-1">
                Class / Batch
              </label>
              <input
                id="att-class"
                type="text"
                required
                maxLength={60}
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. B.Tech CSE · Sem 4 (Sec A)"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={submittingAttendance}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submittingAttendance ? 'Marking...' : 'Mark Attendance (Present)'}</span>
            </button>
          </form>
        </div>

        {/* Attendance Register / History */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Attendance Register</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Recent library &amp; class period check-ins
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {attendanceLogs.length} {attendanceLogs.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {attendanceLogs.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <ClipboardCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-800">No attendance marked yet</p>
              <p className="text-xs text-slate-500">
                Use the check-in form on the left or click &ldquo;Check In for Class&rdquo; in the
                timetable below.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-1">
              {attendanceLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{log.studentName}</p>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {log.rollNumber}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {log.className} · {log.sessionType} · {log.seatCode || 'Walk-in'}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {log.dateKey} · In at {log.checkInTime}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        log.status === 'Present' ? 'text-green-700' : 'text-slate-600'
                      }`}
                    >
                      {log.status === 'Present' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <LogOut className="w-3.5 h-3.5" />
                      )}
                      <span>{log.status}</span>
                    </span>

                    {log.status === 'Present' && (
                      <button
                        type="button"
                        onClick={() => onCheckoutAttendance(log.id)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        Check Out
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Class Library Timetable */}
      <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Class Library Timetable (Monday – Saturday)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Check scheduled class library periods by day or branch and mark class attendance in
              one click
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddSlot((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddSlot ? 'Close Form' : 'Add Class Slot'}</span>
          </button>
        </div>

        {/* Optional Add Custom Class Slot Form */}
        {showAddSlot && (
          <form
            onSubmit={handleCreateSlot}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <div>
              <label htmlFor="tt-day" className="block text-xs font-medium text-slate-600 mb-1">
                Day
              </label>
              <select
                id="tt-day"
                value={newDay}
                onChange={(e) => setNewDay(e.target.value as Weekday)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tt-time" className="block text-xs font-medium text-slate-600 mb-1">
                Time Slot
              </label>
              <input
                id="tt-time"
                type="text"
                required
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="11:00 AM – 12:00 PM"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="tt-class" className="block text-xs font-medium text-slate-600 mb-1">
                Class &amp; Semester
              </label>
              <input
                id="tt-class"
                type="text"
                required
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                placeholder="e.g. B.Tech IT · Sem 4"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="tt-sub" className="block text-xs font-medium text-slate-600 mb-1">
                Subject / Focus
              </label>
              <input
                id="tt-sub"
                type="text"
                required
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="e.g. Web Tech Reference Hour"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="tt-zone" className="block text-xs font-medium text-slate-600 mb-1">
                Reading Zone
              </label>
              <select
                id="tt-zone"
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="Floor 1 · Quiet Reading Hall">Floor 1 · Quiet Reading Hall</option>
                <option value="Floor 2 · Tech & Coding Zone">Floor 2 · Tech &amp; Coding Zone</option>
                <option value="Floor 3 · Group Study Pods">Floor 3 · Group Study Pods</option>
              </select>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="tt-fac" className="block text-xs font-medium text-slate-600 mb-1">
                  Faculty (Optional)
                </label>
                <input
                  id="tt-fac"
                  type="text"
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  placeholder="Prof. Sharma"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 whitespace-nowrap cursor-pointer"
              >
                Save Slot
              </button>
            </div>
          </form>
        )}

        {/* Day Tabs + Search Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All Days', ...WEEKDAYS] as const).map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setDayFilter(day)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  dayFilter === day
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {day === 'All Days' ? 'All Days' : day.slice(0, 3)}
                {day === todayDay ? ' (Today)' : ''}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={classSearch}
            onChange={(e) => setClassSearch(e.target.value)}
            placeholder="Filter by class, branch, or faculty..."
            aria-label="Filter class timetable"
            className="w-full lg:w-64 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        {/* Timetable List */}
        {filteredTimetable.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No class library periods match this day or search filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTimetable.map((slot) => {
              const isToday = slot.day === todayDay;
              return (
                <div
                  key={slot.id}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          isToday ? 'text-blue-700' : 'text-slate-700'
                        }`}
                      >
                        {slot.day}
                        {isToday ? ' · Today' : ''}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        |
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-700 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {slot.timeRange}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-900">{slot.className}</p>
                    <p className="text-xs text-slate-600">
                      <span>{slot.subjectFocus}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MapPin className="w-3 h-3" />
                        {slot.zone}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">{slot.facultyName}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickClassCheckIn(slot)}
                    className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg hover:bg-blue-100 transition-colors self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mark Class Attendance
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
