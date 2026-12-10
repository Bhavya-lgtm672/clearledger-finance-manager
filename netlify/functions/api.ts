import {
  askFinancialAdvisor,
  formatGeminiError,
  generateFinancialInsights,
  type FinancialSnapshotPayload,
} from '../../server/geminiService.ts';

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  body: string | null;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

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

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod === 'GET' && event.path.endsWith('/health')) {
    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({ status: 'ok' }),
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: 'Method not allowed.' }),
    };
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(event.body ?? '{}') as Record<string, unknown>;
  } catch {
    return {
      statusCode: 400,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: 'Invalid JSON request body.' }),
    };
  }

  if (event.path.endsWith('/ai/insights')) {
    if (!isValidSnapshot(parsedBody)) {
      return {
        statusCode: 400,
        headers: JSON_HEADERS,
        body: JSON.stringify({ error: 'Invalid financial snapshot payload.' }),
      };
    }
    try {
      const report = await generateFinancialInsights(parsedBody);
      return {
        statusCode: 200,
        headers: JSON_HEADERS,
        body: JSON.stringify({ report }),
      };
    } catch (error) {
      const formatted = formatGeminiError(error);
      return {
        statusCode: formatted.status,
        headers: JSON_HEADERS,
        body: JSON.stringify({ error: formatted.message }),
      };
    }
  }

  if (event.path.endsWith('/ai/ask')) {
    const question = typeof parsedBody.question === 'string' ? parsedBody.question.trim() : '';
    const snapshot = parsedBody.snapshot;
    if (!question || question.length > 600) {
      return {
        statusCode: 400,
        headers: JSON_HEADERS,
        body: JSON.stringify({ error: 'Please enter a concise question under 600 characters.' }),
      };
    }
    if (!isValidSnapshot(snapshot)) {
      return {
        statusCode: 400,
        headers: JSON_HEADERS,
        body: JSON.stringify({ error: 'Invalid financial snapshot payload.' }),
      };
    }
    try {
      const answer = await askFinancialAdvisor(question, snapshot);
      return {
        statusCode: 200,
        headers: JSON_HEADERS,
        body: JSON.stringify({ answer }),
      };
    } catch (error) {
      const formatted = formatGeminiError(error);
      return {
        statusCode: formatted.status,
        headers: JSON_HEADERS,
        body: JSON.stringify({ error: formatted.message }),
      };
    }
  }

  return {
    statusCode: 404,
    headers: JSON_HEADERS,
    body: JSON.stringify({ error: 'Endpoint not found.' }),
  };
}
