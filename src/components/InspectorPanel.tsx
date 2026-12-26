import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { AgentEngine, ModifiedFile, RawLogEntry } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

interface InspectorPanelProps {
  open: boolean;
  engine: AgentEngine;
  rawLogs: RawLogEntry[];
  modifiedFiles: ModifiedFile[];
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  onClearLogs: () => void;
  t: Translations;
}

const LEVEL_STYLES: Record<RawLogEntry['level'], string> = {
  info: 'text-cyan-300',
  tool: 'text-violet-300',
  stdout: 'text-emerald-300',
  warn: 'text-amber-300',
  error: 'text-rose-400',
  stderr: 'text-rose-300',
};

const DIFF_STATUS_STYLES: Record<ModifiedFile['status'], { label: string; cls: string }> = {
  M: { label: 'M', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  A: { label: 'A', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  D: { label: 'D', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

export function InspectorPanel({
  open,
  engine,
  rawLogs,
  modifiedFiles,
  autoScroll,
  onToggleAutoScroll,
  onClearLogs,
  t,
}: InspectorPanelProps) {
  const [activeTab, setActiveTab] = useState<'logs' | 'files'>('logs');
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [expandedFile, setExpandedFile] = useState<string | null>(
    modifiedFiles[0]?.path ?? null
  );
  const logEndRef = useRef<HTMLDivElement>(null);

  const isMuse = engine === 'muse';

  useEffect(() => {
    if (autoScroll && activeTab === 'logs') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [rawLogs.length, autoScroll, activeTab]);

  useEffect(() => {
    if (modifiedFiles.length > 0 && (!expandedFile || !modifiedFiles.some((f) => f.path === expandedFile))) {
      setExpandedFile(modifiedFiles[0].path);
    }
  }, [modifiedFiles, expandedFile]);

  if (!open) return null;

  const handleCopyAllLogs = async () => {
    const content = rawLogs
      .map((l) => `[${l.timestamp}] [${l.engine.toUpperCase()}] ${l.level.toUpperCase()} ${l.payload}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopiedLogs(true);
      window.setTimeout(() => setCopiedLogs(false), 1500);
    } catch {
      // Ignore clipboard failures in restricted sandboxes
    }
  };

  return (
    <aside className="glass-panel flex h-full w-[340px] shrink-0 flex-col border-l border-slate-700/35 xl:w-[380px]">
      {/* Tab Bar */}
      <div className="flex items-center justify-between border-b border-slate-700/35 px-2.5 py-2">
        <div className="flex items-center gap-1 rounded-md bg-slate-950/65 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              activeTab === 'logs'
                ? isMuse
                  ? 'bg-slate-800/95 text-cyan-300 shadow-sm'
                  : 'bg-slate-800/95 text-emerald-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>{t.jsonlTab}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              activeTab === 'files'
                ? isMuse
                  ? 'bg-slate-800/95 text-violet-300 shadow-sm'
                  : 'bg-slate-800/95 text-emerald-200 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>{t.modifiedFilesTab}</span>
            <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
              {modifiedFiles.length}
            </span>
          </button>
        </div>

        {activeTab === 'logs' && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleAutoScroll}
              title={autoScroll ? t.autoScrollOn : t.autoScrollOff}
              aria-label={t.autoScrollOn}
              className={`inline-flex h-7 w-7 items-center justify-center rounded transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                autoScroll
                  ? isMuse
                    ? 'text-cyan-300'
                    : 'text-emerald-300'
                  : 'text-slate-500'
              }`}
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyAllLogs}
              title={t.copyLogs}
              aria-label={t.copyLogs}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
            >
              {copiedLogs ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              title={t.clearLogs}
              aria-label={t.clearLogs}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Tab Body */}
      {activeTab === 'logs' ? (
        <div className="flex-1 overflow-y-auto bg-[#06090f]/75 p-2.5 font-mono text-[11px] leading-relaxed">
          {rawLogs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center font-sans text-[12px] text-slate-500">
              <Terminal className="mb-2 h-5 w-5 text-slate-600" />
              <p>{t.emptyLogs}</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {rawLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded border border-slate-800/70 bg-slate-900/45 px-2.5 py-1.5 hover:border-slate-700/80"
                >
                  <div className="mb-0.5 flex items-center gap-2 text-[10px] tabular-nums">
                    <span className="text-slate-500">{entry.timestamp}</span>
                    <span
                      className={`font-semibold ${
                        entry.engine === 'opencode' ? 'text-emerald-400' : 'text-cyan-400'
                      }`}
                    >
                      {entry.engine === 'opencode' ? 'OC' : 'M'}
                    </span>
                    <span className={`font-semibold uppercase ${LEVEL_STYLES[entry.level]}`}>
                      {entry.level}
                    </span>
                  </div>
                  <div className="break-all text-slate-300/95">{entry.payload}</div>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2.5">
          {modifiedFiles.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center text-[12px] text-slate-500">
              <FileCode2 className="mb-2 h-5 w-5 text-slate-600" />
              <p>{t.emptyFiles}</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {modifiedFiles.map((file) => {
                const statusMeta = DIFF_STATUS_STYLES[file.status];
                const isExpanded = expandedFile === file.path;

                return (
                  <div
                    key={file.path}
                    className="overflow-hidden rounded-lg border border-slate-700/45 bg-slate-900/45"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedFile(isExpanded ? null : file.path)}
                      className="flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-semibold ${statusMeta.cls}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-slate-200">
                        {file.path}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] tabular-nums">
                        {file.additions > 0 && (
                          <span className="text-emerald-400">+{file.additions}</span>
                        )}
                        {file.deletions > 0 && (
                          <span className="text-rose-400">-{file.deletions}</span>
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-800/80 bg-[#06090f]/90 p-2 font-mono text-[10.5px] leading-relaxed">
                        <pre className="overflow-x-auto">
                          {file.diff.split('\n').map((line, i) => {
                            const cls = line.startsWith('+')
                              ? 'bg-emerald-500/10 text-emerald-300'
                              : line.startsWith('-')
                              ? 'bg-rose-500/10 text-rose-300'
                              : line.startsWith('@@')
                              ? isMuse
                                ? 'text-cyan-400/85'
                                : 'text-emerald-400/85'
                              : 'text-slate-400';
                            return (
                              <div key={i} className={`whitespace-pre px-1.5 ${cls}`}>
                                {line}
                              </div>
                            );
                          })}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
