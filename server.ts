import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  askFinancialAdvisor,
  formatGeminiError,
  generateFinancialInsights,
  type FinancialSnapshotPayload,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function isValidSnapshot(body: unknown): body is FinancialSnapshotPayload {
  if (!body || typeof body !== 'object') return false;
  const candidate = body as Record<string, unknown>;
  return (
    typeof candidate.currency === 'string' &&
    typeof candidate.periodLabel === 'string' &&
    typeof candidate.summary === 'object' &&
    candidate.summary !== null &&
    Array.isArray(candidate.categoryBreakdown) &&
    Array.isArray(candidate.budgetStatus) &&
    Array.isArray(candidate.monthlyTrend)
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/ai/insights', async (req, res) => {
    if (!isValidSnapshot(req.body)) {
      res.status(400).json({ error: 'Invalid financial snapshot payload.' });
      return;
    }

    try {
      const report = await generateFinancialInsights(req.body);
      res.json({ report });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/ask', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const snapshot = body?.snapshot;

    if (!question || question.length > 600) {
      res.status(400).json({ error: 'Please enter a concise question under 600 characters.' });
      return;
    }
    if (!isValidSnapshot(snapshot)) {
      res.status(400).json({ error: 'Invalid financial snapshot payload.' });
      return;
    }

    try {
      const answer = await askFinancialAdvisor(question, snapshot);
      res.json({ answer });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClearLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
