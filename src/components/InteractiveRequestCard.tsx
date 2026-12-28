import { useState } from 'react';
import { Check, HelpCircle, ListChecks, ShieldAlert, ShieldX, Terminal, X } from 'lucide-react';
import type { InteractiveRequest } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

type AnswerValue = string | number | boolean | string[];
type AnswerMap = Record<string, AnswerValue>;

interface InteractiveRequestCardProps {
  request: InteractiveRequest;
  onSubmit: (response: { decision?: 'once' | 'always' | 'reject'; answer?: AnswerMap }) => void;
  onCancel: () => void;
  t: Translations;
}

export function InteractiveRequestCard({ request, onSubmit, onCancel, t }: InteractiveRequestCardProps) {
  const [answers, setAnswers] = useState<AnswerMap>({});
  const isPermission = request.kind === 'permission';
  const fields = request.fields ?? [];

  const setAnswer = (key: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const submitAnswer = (answer: AnswerMap) => {
    onSubmit({ answer });
  };

  const canSubmit = fields.every((field) => {
    if (!field.required) return true;
    const value = answers[field.key];
    return value !== undefined && value !== '' && (!Array.isArray(value) || value.length > 0);
  });

  return (
    <div className="mx-4 mb-2 rounded-xl border border-amber-400/35 bg-amber-950/25 p-3.5 shadow-lg sm:mx-6">
      <div className="flex items-start gap-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
          {isPermission ? <ShieldAlert className="h-4 w-4" /> : <ListChecks className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[12.5px] font-semibold text-amber-100">
              {isPermission ? t.interactivePermissionTitle : (request.title || t.interactiveQuestionTitle)}
            </h3>
            {isPermission && request.action && (
              <span className="rounded border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10.5px] text-amber-200">
                {t.interactiveActionLabel}: {request.action}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-amber-200/70">{t.interactiveRespondHint}</p>

          {request.description && (
            <p className="mt-2 whitespace-pre-wrap text-[12px] leading-relaxed text-slate-200">
              {request.description}
            </p>
          )}

          {isPermission && request.resources && request.resources.length > 0 && (
            <div className="mt-2.5 rounded-lg border border-slate-700/60 bg-[#06090f]/85 px-2.5 py-2">
              <div className="mb-1 text-[10px] uppercase tracking-wide text-slate-500">
                {t.interactiveResourcesLabel}
              </div>
              {request.resources.map((resource) => (
                <div
                  key={resource}
                  className="flex items-center gap-1.5 font-mono text-[11.5px] text-amber-200"
                >
                  <Terminal className="h-3 w-3 shrink-0 text-slate-500" />
                  <span className="break-all">{resource}</span>
                </div>
              ))}
            </div>
          )}

          {!isPermission && (
            <div className="mt-3 space-y-3">
              {fields.map((field) => {
                const value = answers[field.key];
                const isMulti = field.type === 'multiselect';
                return (
                  <div key={field.key}>
                    {(field.title || field.description) && (
                      <div className="mb-1.5">
                        {field.title && (
                          <div className="text-[12px] font-medium text-slate-100">{field.title}</div>
                        )}
                        {field.description && (
                          <div className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                            {field.description}
                          </div>
                        )}
                      </div>
                    )}

                    {field.options && field.options.length > 0 ? (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {field.options.map((option) => {
                          const selected = isMulti
                            ? Array.isArray(value) && value.includes(option.value)
                            : value === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => {
                                if (isMulti) {
                                  const current = Array.isArray(value) ? value : [];
                                  setAnswer(
                                    field.key,
                                    selected
                                      ? current.filter((item) => item !== option.value)
                                      : [...current, option.value]
                                  );
                                } else if (fields.length === 1) {
                                  submitAnswer({ [field.key]: option.value });
                                } else {
                                  setAnswer(field.key, option.value);
                                }
                              }}
                              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                                selected
                                  ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-100'
                                  : 'border-slate-700/60 bg-slate-900/70 text-slate-200 hover:border-amber-400/45 hover:bg-slate-800/70'
                              }`}
                            >
                              {selected ? (
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                              ) : (
                                <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                              )}
                              <span className="min-w-0">
                                <span className="block text-[12px] font-medium">{option.label}</span>
                                {option.description && (
                                  <span className="mt-0.5 block text-[10.5px] leading-relaxed text-slate-400">
                                    {option.description}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : field.type === 'boolean' ? (
                      <div className="flex gap-2">
                        {[true, false].map((choice) => (
                          <button
                            key={String(choice)}
                            type="button"
                            onClick={() => {
                              if (fields.length === 1) submitAnswer({ [field.key]: choice });
                              else setAnswer(field.key, choice);
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                              value === choice
                                ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-100'
                                : 'border-slate-700/60 bg-slate-900/70 text-slate-200 hover:border-amber-400/45'
                            }`}
                          >
                            {choice ? 'Yes' : 'No'}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        type={field.type === 'number' || field.type === 'integer' ? 'number' : 'text'}
                        value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
                        onChange={(e) => setAnswer(field.key, e.target.value)}
                        placeholder={t.interactiveTextPlaceholder}
                        className="w-full rounded-lg border border-slate-700/60 bg-slate-950/80 px-3 py-1.5 text-[12px] text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}
              {fields.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={() => submitAnswer(answers)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-1.5 text-[12px] font-semibold text-slate-950 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.interactiveSubmit}
                  </button>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-[12px] text-slate-300 hover:border-rose-500/40 hover:text-rose-200"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.interactiveCancel}
                  </button>
                </div>
              )}
            </div>
          )}

          {isPermission && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSubmit({ decision: 'once' })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-1.5 text-[12px] font-semibold text-slate-950 transition-opacity hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                {t.interactiveAllowOnce}
              </button>
              <button
                type="button"
                onClick={() => onSubmit({ decision: 'always' })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-[12px] font-medium text-emerald-200 hover:bg-emerald-500/20"
              >
                <ListChecks className="h-3.5 w-3.5" />
                {t.interactiveAllowAlways}
              </button>
              <button
                type="button"
                onClick={() => onSubmit({ decision: 'reject' })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-[12px] font-medium text-slate-300 hover:border-rose-500/45 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <ShieldX className="h-3.5 w-3.5" />
                {t.interactiveReject}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
