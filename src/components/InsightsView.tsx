import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowUpRight, Loader2, RefreshCw, Send } from 'lucide-react';
import {
  buildFinancialSnapshot,
  computeSpendingDiagnostics,
  formatMonthLabel,
} from '../lib/analytics';
import type {
  AIInsightReport,
  Budget,
  CurrencyCode,
  Transaction,
} from '../types/finance';

interface InsightsViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  selectedMonth: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
}

interface QAPair {
  id: string;
  question: string;
  answer: string;
}

const STARTER_QUESTIONS = [
  'Where can I realistically cut 15% of my expenses this month?',
  'How healthy is my current savings rate and trend?',
  'Which spending category deserves my attention first?',
  'How balanced are my fixed bills compared to discretionary spending?',
];

export function InsightsView({
  transactions,
  budgets,
  selectedMonth,
  currency,
  monthlySavingsGoal,
}: InsightsViewProps) {
  const [report, setReport] = useState<AIInsightReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [qaHistory, setQaHistory] = useState<QAPair[]>([]);

  const diagnostics = computeSpendingDiagnostics(
    transactions,
    budgets,
    selectedMonth,
    currency,
    monthlySavingsGoal
  );

  const handleGenerateReport = async () => {
    setReportLoading(true);
    setReportError(null);
    try {
      const snapshot = buildFinancialSnapshot(
        transactions,
        budgets,
        selectedMonth,
        currency,
        monthlySavingsGoal
      );
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      const data = (await res.json()) as { report?: AIInsightReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Unable to generate AI report right now.');
      }
      setReport(data.report);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Unable to reach AI financial insights service.'
      );
    } finally {
      setReportLoading(false);
    }
  };

  const submitQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || askLoading) return;
    setAskLoading(true);
    setAskError(null);
    setQuestion('');

    try {
      const snapshot = buildFinancialSnapshot(
        transactions,
        budgets,
        selectedMonth,
        currency,
        monthlySavingsGoal
      );
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: clean, snapshot }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Unable to get an answer right now.');
      }
      setQaHistory((prev) => [
        { id: `qa_${Date.now()}`, question: clean, answer: data.answer! },
        ...prev,
      ]);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to contact AI advisor.');
      setQuestion(clean);
    } finally {
      setAskLoading(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Real-Time Spending Habit Diagnostics */}
      <section aria-label="Spending habit diagnostics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {diagnostics.map((item) => {
          const metricClass =
            item.tone === 'positive'
              ? 'text-emerald-700'
              : item.tone === 'warning'
                ? 'text-amber-700'
                : 'text-[#0284C7]';

          return (
            <div
              key={item.id}
              className="bg-white border border-[#DCE7F3] rounded-xl p-5 flex flex-col justify-between space-y-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <p className={`mt-1.5 font-mono tabular-nums text-lg font-semibold ${metricClass}`}>
                  {item.metric}
                </p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
            </div>
          );
        })}
      </section>

      {/* Section 2: AI Financial Report + Ask Finance Advisor */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* AI Report Panel */}
        <div className="xl:col-span-7 bg-white border border-[#DCE7F3] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B192C]">
                AI Financial Review · {formatMonthLabel(selectedMonth)}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Personalized analysis of your cashflow, category trends, and budget adherence.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateReport}
              disabled={reportLoading}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B192C] text-xs font-medium text-white hover:bg-[#13294B] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {reportLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  {report ? 'Refresh Report' : 'Generate AI Report'}
                </>
              )}
            </button>
          </div>

          {reportError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-4"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{reportError}</span>
            </div>
          )}

          {reportLoading && !report && (
            <div className="space-y-3 py-4 animate-pulse">
              <div className="h-5 bg-[#EDF4FB] rounded w-3/4" />
              <div className="h-4 bg-[#EDF4FB] rounded w-full" />
              <div className="h-4 bg-[#EDF4FB] rounded w-5/6" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="h-24 bg-[#F6F9FC] rounded-lg border border-[#EDF4FB]" />
                <div className="h-24 bg-[#F6F9FC] rounded-lg border border-[#EDF4FB]" />
              </div>
            </div>
          )}

          {!report && !reportLoading && !reportError && (
            <div className="bg-[#F6F9FC] border border-[#DCE7F3] rounded-xl p-6 space-y-3">
              <p className="text-sm font-medium text-[#0B192C]">
                Ready to analyze your {formatMonthLabel(selectedMonth)} finances
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Click <strong>Generate AI Report</strong> to receive a tailored review of your
                income, top spending categories, budget risks, and concrete 30-day savings steps
                based on your live ledger.
              </p>
            </div>
          )}

          {report && (
            <div className="space-y-6">
              <div className="bg-[#0B192C] text-white rounded-xl p-5 space-y-2">
                <p className="text-base font-semibold text-white leading-snug">{report.headline}</p>
                <p className="text-sm text-slate-300 leading-relaxed">{report.overview}</p>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#0B192C]">Key Observations</h3>
                <div className="divide-y divide-[#EDF4FB] border-t border-b border-[#EDF4FB]">
                  {report.highlights.map((h, idx) => {
                    const kindLabel =
                      h.kind === 'positive'
                        ? 'Strength'
                        : h.kind === 'warning'
                          ? 'Watch'
                          : 'Opportunity';
                    const kindColor =
                      h.kind === 'positive'
                        ? 'text-emerald-700'
                        : h.kind === 'warning'
                          ? 'text-amber-700'
                          : 'text-[#0284C7]';

                    return (
                      <div key={idx} className="py-3.5 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm">
                            <span className={`text-xs font-semibold ${kindColor}`}>
                              {kindLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-semibold text-[#0B192C]">{h.title}</span>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-medium text-slate-600">
                            {h.impact}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">{h.detail}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#0B192C]">30-Day Action Plan</h3>
                <ol className="space-y-2.5">
                  {report.actionPlan.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-4 py-2.5 px-3.5 rounded-lg bg-[#F6F9FC] text-sm"
                    >
                      <span className="text-[#0B192C] leading-relaxed">
                        <strong className="font-mono tabular-nums text-[#0284C7] mr-2">
                          0{idx + 1}.
                        </strong>
                        {item.step}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0 mt-0.5">
                        {item.estimatedMonthlySavings}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Ask AI Finance Advisor Panel */}
        <div className="xl:col-span-5 bg-white border border-[#DCE7F3] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0B192C]">Ask Finance Advisor</h2>
            <p className="text-xs text-slate-500 mt-1">
              Ask specific questions grounded in your {formatMonthLabel(selectedMonth)} numbers.
            </p>
          </div>

          <div className="space-y-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={askLoading}
                onClick={() => void submitQuestion(q)}
                className="w-full flex items-center justify-between gap-3 text-left px-3.5 py-2.5 rounded-lg border border-[#DCE7F3] text-xs font-medium text-[#0B192C] hover:bg-[#F6F9FC] hover:border-[#38BDF8] transition-colors disabled:opacity-50"
              >
                <span className="leading-snug">{q}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
              </button>
            ))}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={600}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about budgets, savings, or spending..."
              aria-label="Ask a financial question"
              className="flex-1 h-10 px-3.5 rounded-lg border border-[#DCE7F3] text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
            />
            <button
              type="submit"
              disabled={askLoading || !question.trim()}
              aria-label="Send question"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0B192C] text-white hover:bg-[#13294B] transition-colors disabled:opacity-50 shrink-0"
            >
              {askLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>

          {askError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{askError}</span>
            </div>
          )}

          {qaHistory.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-[#EDF4FB] max-h-[420px] overflow-y-auto">
              {qaHistory.map((item) => (
                <div key={item.id} className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0284C7]">{item.question}</p>
                  <p className="text-sm text-[#0B192C] leading-relaxed whitespace-pre-line bg-[#F6F9FC] rounded-lg p-3.5">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
