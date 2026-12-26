import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FilePenLine,
  Loader2,
  ShieldX,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { ExecutionLogStep } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

interface ExecutionLogAccordionProps {
  steps: ExecutionLogStep[];
  defaultOpen?: boolean;
  t: Translations;
}

function StepIcon({ kind, status }: { kind: ExecutionLogStep['kind']; status: ExecutionLogStep['status'] }) {
  if (status === 'running') {
    return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" />;
  }
  if (status === 'denied' || status === 'error') {
    return <ShieldX className="h-3.5 w-3.5 shrink-0 text-rose-400" />;
  }
  switch (kind) {
    case 'shell':
      return <Terminal className="h-3.5 w-3.5 shrink-0 text-amber-300" />;
    case 'file_edit':
      return <FilePenLine className="h-3.5 w-3.5 shrink-0 text-emerald-300" />;
    case 'thinking':
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300" />;
    default:
      return <Wrench className="h-3.5 w-3.5 shrink-0 text-cyan-300" />;
  }
}

export function ExecutionLogAccordion({
  steps,
  defaultOpen = false,
  t,
}: ExecutionLogAccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);

  if (!steps.length) return null;

  const totalMs = steps.reduce((acc, s) => acc + (s.durationMs ?? 0), 0);
  const hasDenied = steps.some((s) => s.status === 'denied' || s.status === 'error');

  return (
    <div className="mb-3 overflow-hidden rounded-lg border border-slate-700/45 bg-slate-950/50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
      >
        <div className="flex min-w-0 items-center gap-2">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
          <span className="truncate text-[12px] font-medium text-slate-200">
            {t.agentLogTitle}
          </span>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {steps.length} {steps.length === 1 ? t.stepLabel : t.stepsLabel}
            {totalMs > 0 ? ` · ${(totalMs / 1000).toFixed(2)}s` : ''}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium">
          {hasDenied ? (
            <>
              <ShieldX className="h-3.5 w-3.5 text-rose-400" />
              <span className="text-rose-300">{t.actionDenied}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-slate-400">JSONL</span>
            </>
          )}
        </span>
      </button>

      {open && (
        <div className="divide-y divide-slate-800/70 border-t border-slate-800/80">
          {steps.map((step) => {
            const isStepOpen = expandedStepId === step.id;
            return (
              <div key={step.id} className="bg-[#070b13]/75">
                <button
                  type="button"
                  onClick={() => setExpandedStepId(isStepOpen ? null : step.id)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-slate-900/55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
                >
                  <StepIcon kind={step.kind} status={step.status} />
                  <span className="min-w-0 flex-1 truncate text-[12px] text-slate-300">
                    {step.summary}
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] text-slate-500 tabular-nums">
                    {step.tool}
                    {typeof step.durationMs === 'number' && step.durationMs > 0
                      ? ` · ${step.durationMs}ms`
                      : ''}
                  </span>
                </button>

                {isStepOpen && (
                  <div className="space-y-2 border-t border-slate-800/60 bg-[#05080e] px-3.5 py-2.5 font-mono text-[11px]">
                    <div>
                      <div className="mb-1 text-[10px] text-slate-500">{t.argsLabel}</div>
                      <pre className="overflow-x-auto rounded bg-slate-900/70 p-2 text-cyan-200/90">
                        {JSON.stringify(step.args, null, 2)}
                      </pre>
                    </div>
                    {step.output && (
                      <div>
                        <div className="mb-1 text-[10px] text-slate-500">{t.outputLabel}</div>
                        <pre className="overflow-x-auto rounded bg-slate-900/70 p-2 text-slate-300 whitespace-pre-wrap">
                          {step.output}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
