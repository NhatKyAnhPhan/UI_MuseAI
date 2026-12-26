import { Check, CheckCheck, ShieldAlert, ShieldCheck, ShieldX, Terminal } from 'lucide-react';
import type { ApprovalAction, ApprovalRequest } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

interface ApprovalCardProps {
  approval: ApprovalRequest;
  onRespond: (requestId: string, action: ApprovalAction) => void;
  t: Translations;
}

export function ApprovalCard({ approval, onRespond, t }: ApprovalCardProps) {
  const isPending = approval.status === 'pending';
  const isOpenCode = approval.engine === 'opencode';

  if (!isPending) {
    const isDenied = approval.status === 'denied';
    return (
      <div
        className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-[12px] ${
          isDenied
            ? 'border-rose-500/25 bg-rose-950/20 text-rose-200'
            : 'border-emerald-500/25 bg-emerald-950/20 text-emerald-200'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {isDenied ? (
            <ShieldX className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span className="truncate font-mono text-[11.5px] opacity-90">
            {approval.command}
          </span>
        </div>
        <span className="shrink-0 font-medium">
          {approval.status === 'approved_all'
            ? t.approvedAll
            : approval.status === 'approved'
            ? t.approved
            : t.denied}
        </span>
      </div>
    );
  }

  const riskLabel =
    approval.risk === 'high'
      ? t.riskHigh
      : approval.risk === 'medium'
      ? t.riskMedium
      : t.riskLow;

  const riskColor =
    approval.risk === 'high'
      ? 'text-rose-300'
      : approval.risk === 'medium'
      ? 'text-amber-300'
      : 'text-cyan-300';

  return (
    <div className="neon-approval-card mt-4 rounded-xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-[13px] font-semibold text-slate-100">
              {t.permissionRequired}
            </h4>
            <p className="text-[11.5px] text-slate-400">
              {isOpenCode ? 'OpenCode' : 'Meta Muse'} {t.wantsToRun} ·{' '}
              <span className={riskColor}>{riskLabel}</span>
            </p>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-300">
        {approval.reason}
      </p>

      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-700/60 bg-[#06090f]/90 px-3 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[12px] text-amber-200">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span className="whitespace-pre">{approval.command}</span>
        </div>
      </div>

      {approval.targetPaths.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
          <span>{t.targetsLabel}</span>
          {approval.targetPaths.map((p, i) => (
            <span key={p} className="font-mono text-slate-300">
              {p}
              {i < approval.targetPaths.length - 1 ? ',' : ''}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRespond(approval.id, 'approve')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold text-slate-950 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 ${
            isOpenCode
              ? 'bg-gradient-to-r from-emerald-400 to-teal-400 focus-visible:ring-emerald-400'
              : 'bg-gradient-to-r from-cyan-400 to-sky-400 focus-visible:ring-cyan-400'
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          <span>{t.approve}</span>
        </button>

        <button
          type="button"
          onClick={() => onRespond(approval.id, 'approve_all')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
            isOpenCode
              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20 focus-visible:ring-emerald-400'
              : 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20 focus-visible:ring-cyan-400'
          }`}
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>{t.approveAll}</span>
        </button>

        <button
          type="button"
          onClick={() => onRespond(approval.id, 'deny')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3.5 py-1.5 text-[12px] font-medium text-slate-300 transition-colors hover:border-rose-500/45 hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <ShieldX className="h-3.5 w-3.5" />
          <span>{t.deny}</span>
        </button>
      </div>
    </div>
  );
}
