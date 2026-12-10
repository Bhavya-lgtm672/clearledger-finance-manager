import { GoogleGenAI, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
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

export interface FinancialSnapshotPayload {
  currency: string;
  periodLabel: string;
  summary: {
    totalBalance: number;
    monthlyIncome: number;
    monthlyExpenses: number;
    monthlySavings: number;
    savingsRate: number;
    monthlySavingsGoal: number;
  };
  categoryBreakdown: Array<{
    category: string;
    spent: number;
    sharePercent: number;
  }>;
  budgetStatus: Array<{
    category: string;
    spent: number;
    limit: number;
    percentUsed: number;
  }>;
  monthlyTrend: Array<{
    month: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  topExpenses: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
  }>;
}

export interface AIInsightReport {
  headline: string;
  overview: string;
  highlights: Array<{
    title: string;
    detail: string;
    impact: string;
    kind: 'positive' | 'warning' | 'opportunity';
  }>;
  actionPlan: Array<{
    step: string;
    estimatedMonthlySavings: string;
  }>;
}

export async function generateFinancialInsights(
  payload: FinancialSnapshotPayload
): Promise<AIInsightReport> {
  const ai = createGeminiClient();

  const prompt = [
    `Analyze this personal finance snapshot for ${payload.periodLabel} (currency: ${payload.currency}).`,
    'Provide grounded, practical, personalized financial insights using the exact figures below.',
    'Do not invent transactions or categories not present in the data.',
    JSON.stringify(payload),
  ].join('\n\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a pragmatic personal finance advisor. Write concise, direct, human-readable financial guidance grounded strictly in the user data provided. Avoid jargon, fluff, and generic disclaimers.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: {
            type: Type.STRING,
            description: 'A sharp 1-sentence assessment of the user’s current financial position.',
          },
          overview: {
            type: Type.STRING,
            description: '2-3 concise sentences summarizing cashflow, savings rate, and top spending driver.',
          },
          highlights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Short 3-6 word insight title.' },
                detail: { type: Type.STRING, description: '1-2 sentences citing exact user figures.' },
                impact: { type: Type.STRING, description: 'Short quantified takeaway (e.g., "Saves ~$140/mo" or "88% of cap").' },
                kind: {
                  type: Type.STRING,
                  enum: ['positive', 'warning', 'opportunity'],
                },
              },
              required: ['title', 'detail', 'impact', 'kind'],
            },
          },
          actionPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                step: { type: Type.STRING, description: 'Concrete 30-day action step.' },
                estimatedMonthlySavings: {
                  type: Type.STRING,
                  description: 'Realistic monthly savings estimate or outcome (e.g., "$95/month").',
                },
              },
              required: ['step', 'estimatedMonthlySavings'],
            },
          },
        },
        required: ['headline', 'overview', 'highlights', 'actionPlan'],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return JSON.parse(text) as AIInsightReport;
}

export async function askFinancialAdvisor(
  question: string,
  payload: FinancialSnapshotPayload
): Promise<string> {
  const ai = createGeminiClient();

  const prompt = [
    `User question: ${question}`,
    `Financial snapshot (${payload.periodLabel}, ${payload.currency}):`,
    JSON.stringify(payload),
  ].join('\n\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a personal finance advisor inside ClearLedger. Answer the user’s question in 3-5 clear sentences or concise bullet points using their exact numbers and categories. Be practical, accurate, and direct. Keep the answer under 180 words.',
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return text;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'MISSING_API_KEY') {
    return {
      status: 503,
      message: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets (or Netlify Environment Variables) to enable AI insights.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'The configured Gemini API key was rejected. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: 'Unable to reach the AI advisor right now. Please try again shortly.',
  };
}
