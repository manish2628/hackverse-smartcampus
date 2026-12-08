import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

// Create a shared Gemini client on the server so the API key never reaches the browser
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Format Gemini API errors into clear, actionable HTTP responses
function handleGeminiError(error: unknown, res: express.Response) {
  if (error instanceof Error && error.message === 'MISSING_API_KEY') {
    return res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets and try again.',
    });
  }

  const errObj = error as { status?: number; message?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;
  const rawMessage = errObj?.message || 'Unexpected error communicating with Gemini AI.';

  if (status === 400 || rawMessage.includes('API_KEY_INVALID')) {
    return res.status(400).json({
      error:
        'The configured Gemini API key appears invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return res.status(403).json({
      error:
        'Permission denied by Gemini API. Check your key permissions in Settings > Secrets.',
    });
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error:
        'Gemini API rate limit reached. Please wait a few seconds before trying again.',
    });
  }

  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: rawMessage,
  });
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  message?: string;
  language?: 'auto' | 'english' | 'hindi' | 'hinglish';
  history?: ChatHistoryItem[];
  libraryContext?: string;
}

interface StudyHelpRequestBody {
  mode?: 'notes' | 'mcq' | 'explain';
  topic?: string;
  subject?: string;
  language?: 'english' | 'hindi' | 'hinglish';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check route
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  // Secure AI Library Assistant endpoint
  app.post('/api/ai/assistant', async (req, res) => {
    try {
      const body = req.body as AssistantRequestBody;
      const message = body.message?.trim();
      if (!message) {
        return res.status(400).json({ error: 'Please enter a question for the library assistant.' });
      }

      const ai = getGeminiClient();
      const language = body.language || 'auto';
      const languageRule =
        language === 'hindi'
          ? 'Reply in clear, natural Hindi (Devanagari script), keeping technical terms in English brackets where helpful.'
          : language === 'hinglish'
            ? 'Reply in friendly, easy-to-understand Hinglish (Hindi written in Roman script mixed with English academic terms).'
            : language === 'english'
              ? 'Reply in clear, concise academic English.'
              : 'Match the language of the student query: if the student writes in Hindi, reply in Hindi; if Hinglish, reply in Hinglish; if English, reply in English.';

      const systemInstruction = [
        'You are Grantha AI, a helpful college smart library assistant and study mentor.',
        languageRule,
        'Help students with:',
        '1. Finding library books, checking rack/floor locations, and suggesting the best textbooks from the library catalog.',
        '2. Explaining difficult college subjects clearly with relatable examples.',
        '3. Giving library study etiquette and exam preparation advice.',
        'Always mention specific book titles and rack locations when recommending books from the catalog below. Keep responses focused, well-structured with short bullet points, and under 250 words unless deeper explanation is needed.',
        body.libraryContext ? `\nCURRENT LIBRARY CATALOG & SEAT SNAPSHOT:\n${body.libraryContext}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      // Format recent conversation history into a single clean prompt context
      const recentHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const historyBlock = recentHistory
        .map((item) => `${item.role === 'user' ? 'Student' : 'Assistant'}: ${item.text}`)
        .join('\n');

      const prompt = historyBlock
        ? `Previous conversation:\n${historyBlock}\n\nStudent's new question: ${message}`
        : message;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'Received an empty response from Gemini AI. Please retry.' });
      }

      return res.json({ reply });
    } catch (error) {
      return handleGeminiError(error, res);
    }
  });

  // Secure AI Study Help endpoint (Short Notes, MCQs, Hinglish Topic Explainer)
  app.post('/api/ai/study-help', async (req, res) => {
    try {
      const body = req.body as StudyHelpRequestBody;
      const topic = body.topic?.trim();
      const mode = body.mode || 'notes';
      const subject = body.subject?.trim() || 'General College Studies';
      const language = body.language || 'hinglish';

      if (!topic) {
        return res.status(400).json({ error: 'Please enter a topic to generate study material.' });
      }

      const ai = getGeminiClient();

      if (mode === 'mcq') {
        const mcqPrompt = `Generate 5 college-level multiple-choice questions (MCQs) on the topic "${topic}" under subject "${subject}".
Language preference: ${language === 'hindi' ? 'Hindi (Devanagari)' : language === 'hinglish' ? 'Hinglish (easy Roman Hindi + English technical terms)' : 'Clear English'}.
Each question must have exactly 4 distinct options, a valid correctIndex (0 to 3), and a concise 1-2 sentence explanation of why that answer is correct.`;

        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: mcqPrompt,
          config: {
            systemInstruction:
              'You are an experienced college professor creating accurate, concept-testing multiple choice practice quizzes.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Short quiz title covering the topic.',
                },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                    required: ['question', 'options', 'correctIndex', 'explanation'],
                  },
                },
              },
              required: ['title', 'questions'],
            },
          },
        });

        const rawJson = (response.text ?? '{}').trim();
        const parsed = JSON.parse(rawJson) as {
          title?: string;
          questions?: Array<{
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
          }>;
        };

        if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
          return res.status(502).json({ error: 'Could not generate MCQs for this topic. Please try again.' });
        }

        return res.json({
          mode: 'mcq',
          quiz: {
            title: parsed.title || `${topic} Practice Quiz`,
            questions: parsed.questions,
          },
        });
      }

      if (mode === 'explain') {
        const explainPrompt = `Explain the topic "${topic}" (Subject: ${subject}) in simple, beginner-friendly Hinglish (Roman Hindi mixed with clear English technical terms).
Structure your explanation cleanly with:
1. Simple Meaning (Ek line mein matlab)
2. Real-Life Analogy (Rozmarra ki zindagi ka example)
3. Step-by-Step Breakdown (Key points)
4. Exam Memory Tip (Yaad rakhne ka shortcut)
Keep it clear, accurate, and around 200-280 words.`;

        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: explainPrompt,
          config: {
            systemInstruction:
              'You are a friendly senior college tutor who explains tough academic topics in crystal-clear Hinglish without jargon overload.',
          },
        });

        return res.json({
          mode: 'explain',
          content: response.text?.trim() || 'No explanation generated.',
        });
      }

      // Default mode: 'notes'
      const langDesc =
        language === 'hindi'
          ? 'Hindi (Devanagari script with English technical keywords)'
          : language === 'hinglish'
            ? 'Hinglish (Roman Hindi + English technical terms)'
            : 'Clear academic English';

      const notesPrompt = `Create concise, exam-ready short revision notes for college students on "${topic}" (Subject: ${subject}) in ${langDesc}.
Organize into:
- Core Definition
- Key Concepts / Bullet Points (4-6 crisp points)
- Important Formula, Syntax, or Example (if applicable)
- Common Exam Question / Viva Tip
Keep formatting clean using headings and bullet points.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: notesPrompt,
        config: {
          systemInstruction:
            'You create crisp, high-yield college revision notes tailored for quick semester exam preparation.',
        },
      });

      return res.json({
        mode: 'notes',
        content: response.text?.trim() || 'No notes generated.',
      });
    } catch (error) {
      return handleGeminiError(error, res);
    }
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Grantha Smart Library running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
