import {
  Activity,
  DollarSign,
  Eraser,
  FolderGit2,
  MessageSquarePlus,
  Trash2,
} from 'lucide-react';
import type { AgentEngine, AgentSession } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';
import { formatRelativeTime } from '../utils/formatters';

interface SidebarProps {
  open: boolean;
  engine: AgentEngine;
  sessions: AgentSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onQuickAction: (action: 'usage' | 'git_status' | 'clear_cache') => void;
  isBusy: boolean;
  t: Translations;
}

export function Sidebar({
  open,
  engine,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onQuickAction,
  isBusy,
  t,
}: SidebarProps) {
  if (!open) return null;

  const isMuse = engine === 'muse';

  return (
    <aside className="glass-panel flex h-full w-[262px] shrink-0 flex-col border-r border-slate-700/35">
      {/* Primary New Session CTA */}
      <div className="p-3">
        <button
          type="button"
          onClick={onNewSession}
          className="neon-border-btn flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-100 transition-transform duration-150 hover:text-white active:scale-[0.99] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
        >
          <MessageSquarePlus
            className={`h-4 w-4 ${isMuse ? 'text-cyan-300' : 'text-emerald-300'}`}
          />
          <span className="whitespace-nowrap">{t.newSession}</span>
        </button>
      </div>

      {/* Recent Sessions */}
      <div className="flex min-h-0 flex-1 flex-col px-2.5">
        <div className="px-2 pb-1.5 pt-1 text-[11px] font-medium text-slate-400">
          {t.recentSessions}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-0.5" aria-label={t.recentSessions}>
          {sessions.length === 0 ? (
            <div className="px-2 py-6 text-center text-[12px] text-slate-500">
              {t.noSessions}
            </div>
          ) : (
            sessions.map((session) => {
              const active = session.id === activeSessionId;
              const isOpenCodeSession = session.engine === 'opencode';

              return (
                <div
                  key={session.id}
                  onClick={() => onSelectSession(session.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSession(session.id);
                    }
                  }}
                  className={`group relative flex cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                    active
                      ? isMuse
                        ? 'bg-gradient-to-r from-cyan-500/14 via-slate-800/75 to-violet-500/12 text-slate-100 ring-1 ring-inset ring-cyan-400/30'
                        : 'bg-gradient-to-r from-emerald-500/14 via-slate-800/75 to-slate-700/20 text-slate-100 ring-1 ring-inset ring-emerald-400/30'
                      : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    {/* Small Engine History Tag (M / OC) */}
                    <span
                      title={isOpenCodeSession ? 'OpenCode CLI' : 'Meta Muse Code CLI'}
                      className={`mt-0.5 inline-flex h-[18px] min-w-[22px] shrink-0 items-center justify-center rounded border px-1 font-mono text-[9.5px] font-semibold leading-none ${
                        isOpenCodeSession
                          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                          : 'border-cyan-400/35 bg-cyan-500/12 text-cyan-300'
                      }`}
                    >
                      {isOpenCodeSession ? 'OC' : 'M'}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium leading-snug">
                        {session.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                        <span>{formatRelativeTime(session.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {session.messages.length} {t.msgShort}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    title={t.deleteSession}
                    aria-label={`${t.deleteSession} ${session.title}`}
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 opacity-0 transition-opacity hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </nav>
      </div>

      {/* Quick Actions */}
      <div className="mt-2 border-t border-slate-700/35 p-2.5">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-400">
          {t.quickActions}
        </div>
        <div className="space-y-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickAction('usage')}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-slate-300 transition-colors hover:bg-slate-800/65 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              isMuse ? 'hover:text-cyan-200' : 'hover:text-emerald-200'
            }`}
          >
            {isMuse ? (
              <Activity className="h-3.5 w-3.5 shrink-0 text-cyan-400/85" />
            ) : (
              <DollarSign className="h-3.5 w-3.5 shrink-0 text-emerald-400/85" />
            )}
            <span className="truncate">{isMuse ? t.checkUsage : t.checkCost}</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickAction('git_status')}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-slate-300 transition-colors hover:bg-slate-800/65 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
          >
            <FolderGit2
              className={`h-3.5 w-3.5 shrink-0 ${isMuse ? 'text-violet-400/85' : 'text-slate-400'}`}
            />
            <span className="truncate">{t.gitStatus}</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickAction('clear_cache')}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-slate-300 transition-colors hover:bg-slate-800/65 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
          >
            <Eraser className="h-3.5 w-3.5 shrink-0 text-amber-400/85" />
            <span className="truncate">{t.clearCache}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
