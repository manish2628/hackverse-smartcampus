import React, { useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Languages,
  Loader2,
  XCircle,
} from 'lucide-react';
import type { McqQuiz } from '../types/library';
import { FormattedText } from './FormattedText';

type StudyMode = 'notes' | 'mcq' | 'explain';
type StudyLanguage = 'hinglish' | 'english' | 'hindi';

const QUICK_TOPICS = [
  { topic: 'Deadlock in Operating Systems', subject: 'Computer Science' },
  { topic: 'Binary Search Trees & Traversals', subject: 'Computer Science' },
  { topic: 'DBMS Normalization (1NF to BCNF)', subject: 'Computer Science' },
  { topic: 'TCP 3-Way Handshake', subject: 'Computer Science' },
  { topic: 'Laplace Transform Basics', subject: 'Mathematics' },
  { topic: 'MOSFET Working Principle', subject: 'Physics & Electronics' },
];

export const StudyHelpView: React.FC = () => {
  const [mode, setMode] = useState<StudyMode>('notes');
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('Deadlock in Operating Systems');
  const [language, setLanguage] = useState<StudyLanguage>('hinglish');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textOutput, setTextOutput] = useState<string | null>(null);
  const [quizOutput, setQuizOutput] = useState<McqQuiz | null>(null);

  // Interactive MCQ state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (overrideMode?: StudyMode) => {
    const activeMode = overrideMode || mode;
    const trimmedTopic = topic.trim();
    if (!trimmedTopic || isLoading) return;

    setIsLoading(true);
    setError(null);
    setCopied(false);

    try {
      const response = await fetch('/api/ai/study-help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: activeMode,
          topic: trimmedTopic,
          subject,
          language: activeMode === 'explain' ? 'hinglish' : language,
        }),
      });

      const data = (await response.json()) as {
        mode?: StudyMode;
        content?: string;
        quiz?: McqQuiz;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate study material.');
      }

      if (activeMode === 'mcq' && data.quiz) {
        setQuizOutput(data.quiz);
        setTextOutput(null);
        setSelectedAnswers({});
        setQuizSubmitted(false);
      } else if (data.content) {
        setTextOutput(data.content);
        setQuizOutput(null);
      } else {
        throw new Error('Received empty output from Gemini AI.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study content right now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = async () => {
    if (!textOutput) return;
    try {
      await navigator.clipboard.writeText(textOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unsupported
    }
  };

  const score = quizOutput
    ? quizOutput.questions.reduce(
        (acc, q, idx) => (selectedAnswers[idx] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Mode Selector + Generator Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        {/* Study Tool Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('notes')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'notes'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-blue-700" />
              <span>Short Notes</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('mcq')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'mcq'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-blue-700" />
              <span>MCQ Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('explain')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'explain'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Languages className="w-3.5 h-3.5 text-blue-700" />
              <span>Hinglish Explainer</span>
            </button>
          </div>

          {mode !== 'explain' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Language:</span>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'hinglish', label: 'Hinglish' },
                    { id: 'english', label: 'English' },
                    { id: 'hindi', label: 'Hindi' },
                  ] as const
                ).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setLanguage(lang.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      language === lang.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Inputs Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label htmlFor="study-subject" className="block text-xs font-medium text-slate-600 mb-1.5">
              Subject
            </label>
            <select
              id="study-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="Computer Science">Computer Science</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Physics & Electronics">Physics &amp; Electronics</option>
              <option value="Management & Economics">Management &amp; Economics</option>
              <option value="General Studies">General Studies</option>
            </select>
          </div>

          <div className="md:col-span-6">
            <label htmlFor="study-topic" className="block text-xs font-medium text-slate-600 mb-1.5">
              Topic or Chapter Name
            </label>
            <input
              id="study-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter any topic (e.g., Dijkstra Algorithm, Paging, Fourier Series)..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="button"
              disabled={isLoading || !topic.trim()}
              onClick={() => handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating</span>
                </>
              ) : (
                <span>
                  {mode === 'mcq' ? 'Create Quiz' : mode === 'explain' ? 'Explain' : 'Make Notes'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-slate-500">Quick Topics:</span>
          {QUICK_TOPICS.map((preset) => (
            <button
              key={preset.topic}
              type="button"
              onClick={() => {
                setTopic(preset.topic);
                setSubject(preset.subject);
              }}
              className="px-2.5 py-1 text-xs bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {preset.topic}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-red-900">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm font-medium">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => handleGenerate()}
            className="px-3.5 py-1.5 bg-white border border-red-300 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
          <div className="space-y-2.5">
            <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-4/6 bg-slate-100 rounded animate-pulse" />
          </div>
        </div>
      )}

      {/* Text Output (Short Notes or Hinglish Explainer) */}
      {!isLoading && textOutput && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-blue-700">
                {mode === 'explain' ? 'Hinglish Topic Breakdown' : 'Exam Revision Notes'} · {subject}
              </p>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">{topic}</h3>
            </div>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-green-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Notes</span>
                </>
              )}
            </button>
          </div>
          <FormattedText text={textOutput} />
        </div>
      )}

      {/* Interactive MCQ Quiz Output */}
      {!isLoading && quizOutput && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-blue-700">Practice Quiz · {subject}</p>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">{quizOutput.title}</h3>
            </div>
            {quizSubmitted && (
              <div className="px-3.5 py-2 rounded-lg bg-slate-100 text-sm font-bold text-slate-900 tabular-nums">
                Score: {score} / {quizOutput.questions.length}
              </div>
            )}
          </div>

          <div className="space-y-6">
            {quizOutput.questions.map((q, qIdx) => {
              const userChoice = selectedAnswers[qIdx];
              const isCorrect = userChoice === q.correctIndex;

              return (
                <div key={qIdx} className="pb-5 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-3">
                  <p className="text-sm font-semibold text-slate-900">
                    <span className="font-mono text-blue-700 mr-2 tabular-nums">Q{qIdx + 1}.</span>
                    {q.question}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = userChoice === optIdx;
                      const isRightAnswer = q.correctIndex === optIdx;

                      let btnStyle =
                        'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100';
                      if (quizSubmitted) {
                        if (isRightAnswer) {
                          btnStyle = 'bg-green-50 border-green-400 text-green-950 font-medium';
                        } else if (isPicked && !isRightAnswer) {
                          btnStyle = 'bg-red-50 border-red-300 text-red-900';
                        } else {
                          btnStyle = 'bg-slate-50 border-slate-200 text-slate-500';
                        }
                      } else if (isPicked) {
                        btnStyle = 'bg-blue-50 border-blue-600 text-blue-950 font-medium';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={quizSubmitted}
                          onClick={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                          }
                          className={`text-left px-3.5 py-2.5 text-xs sm:text-sm border rounded-lg transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnStyle}`}
                        >
                          <span>
                            <span className="font-mono font-semibold mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            {opt}
                          </span>
                          {quizSubmitted && isRightAnswer && (
                            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                          )}
                          {quizSubmitted && isPicked && !isRightAnswer && (
                            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {quizSubmitted && (
                    <div
                      className={`text-xs p-3 rounded-lg border ${
                        isCorrect
                          ? 'bg-green-50/70 border-green-200 text-green-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="font-semibold">
                        {isCorrect ? 'Correct: ' : 'Explanation: '}
                      </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            {!quizSubmitted ? (
              <button
                type="button"
                disabled={Object.keys(selectedAnswers).length < quizOutput.questions.length}
                onClick={() => setQuizSubmitted(true)}
                className="px-5 py-2.5 bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Check Answers ({Object.keys(selectedAnswers).length}/{quizOutput.questions.length})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedAnswers({});
                  setQuizSubmitted(false);
                }}
                className="px-4 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Retake Same Quiz
              </button>
            )}
          </div>
        </div>
      )}

      {/* Initial Empty State before first generation */}
      {!isLoading && !textOutput && !quizOutput && !error && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <BookMarked className="w-8 h-8 text-blue-700 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">Ready for Exam Prep</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Pick a mode above (Short Notes, MCQ Quiz, or Hinglish Explainer), enter any college
            topic, and click the action button to generate study material.
          </p>
        </div>
      )}
    </div>
  );
};
