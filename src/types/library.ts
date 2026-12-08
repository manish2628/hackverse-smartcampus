export type AppSection =
  | 'dashboard'
  | 'seats'
  | 'books'
  | 'attendance'
  | 'assistant'
  | 'study'
  | 'account';

export type SeatStatus = 'available' | 'occupied';

export interface LibrarySeat {
  id: string;
  code: string;
  floor: string;
  zone: string;
  status: SeatStatus;
  hasPowerOutlet: boolean;
  nearWindow: boolean;
}

export type BookSubject =
  | 'Computer Science'
  | 'Mathematics'
  | 'Physics & Electronics'
  | 'Management & Economics'
  | 'General & Literature';

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  subject: BookSubject;
  edition: string;
  isbn: string;
  rack: string;
  floor: string;
  totalCopies: number;
  availableCopies: number;
  summary: string;
  keywords: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  error?: boolean;
}

export interface McqQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface McqQuiz {
  title: string;
  questions: McqQuestion[];
}

export type Weekday =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export interface ClassLibrarySlot {
  id: string;
  day: Weekday;
  timeRange: string;
  className: string;
  department: string;
  subjectFocus: string;
  zone: string;
  facultyName: string;
}

export type AttendanceSessionType =
  | 'Class Library Period'
  | 'Self Study'
  | 'Book Issue / Return';

export interface AttendanceRecord {
  id: string;
  studentName: string;
  rollNumber: string;
  className: string;
  sessionType: AttendanceSessionType;
  seatCode: string;
  dateKey: string;
  checkInTime: string;
  status: 'Present' | 'Checked Out';
}
