import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, Send, Square, X } from 'lucide-react';
import type { AgentEngine, ExecutionStatus } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

interface ComposerProps {
  engine: AgentEngine;
  status: ExecutionStatus;
  onSend: (prompt: string, attachments: string[]) => void;
  onStop: () => void;
  workspace: string;
  t: Translations;
}

export function Composer({ engine, status, onSend, onStop, workspace, t }: ComposerProps) {
  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMuse = engine === 'muse';

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const isRunning = status === 'running';
  const isWaiting = status === 'waiting_approval';
  const canSend = value.trim().length > 0 && !isRunning && !isWaiting;

  const handleSubmit = () => {
    if (!canSend) return;
    onSend(value.trim(), attachments);
    setValue('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const names = Array.from(files).map((f) => f.name);
    setAttachments((prev) => Array.from(new Set([...prev, ...names])));
    e.target.value = '';
  };

  const statusText =
    status === 'running'
      ? t.statusRunning
      : status === 'waiting_approval'
      ? t.statusWaiting
      : t.statusIdle;

  const statusColor =
    status === 'running'
      ? isMuse
        ? 'text-cyan-300'
        : 'text-emerald-300'
      : status === 'waiting_approval'
      ? 'text-amber-300'
      : 'text-slate-500';

  const projectName = workspace.split(/[\\/]/).pop() || 'project';
  const engineLabel = isMuse ? 'Meta Muse Code CLI' : 'OpenCode CLI';

  return (
    <div className="shrink-0 border-t border-slate-700/30 bg-[#070a10]/70 px-4 pb-4 pt-3 backdrop-blur-md">
      <div className="mx-auto max-w-4xl">
        <div
          className={`glass-surface relative overflow-hidden rounded-xl border border-slate-700/60 transition-colors ${
            isMuse
              ? 'focus-within:border-cyan-400/55 focus-within:shadow-[0_0_24px_-12px_rgba(34,211,238,0.45)]'
              : 'focus-within:border-emerald-400/55 focus-within:shadow-[0_0_24px_-12px_rgba(52,211,153,0.42)]'
          }`}
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 px-3 pt-2.5 pb-2">
              {attachments.map((file) => (
                <span
                  key={file}
                  className={`inline-flex items-center gap-1.5 rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] ${
                    isMuse ? 'text-cyan-200' : 'text-emerald-200'
                  }`}
                >
                  <span className="max-w-[180px] truncate">{file}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((f) => f !== file))}
                    aria-label={`Remove ${file}`}
                    className="text-slate-400 hover:text-slate-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isWaiting
                ? t.placeholderWaiting
                : `${t.placeholderPrefix} ${engineLabel} (${projectName})…`
            }
            disabled={isWaiting}
            className="block max-h-[180px] min-h-[46px] w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />

          <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t.attachFile}
                aria-label={t.attachFile}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800/75 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                  isMuse ? 'hover:text-cyan-300' : 'hover:text-emerald-300'
                }`}
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${statusColor}`}>
                {status !== 'idle' && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      status === 'running'
                        ? isMuse
                          ? 'animate-pulse bg-cyan-400'
                          : 'animate-pulse bg-emerald-400'
                        : 'bg-amber-400'
                    }`}
                  />
                )}
                <span>{statusText}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-[11px] text-slate-500 sm:inline">
                {t.shortcutHint}
              </span>

              {isRunning ? (
                <button
                  type="button"
                  onClick={onStop}
                  title={t.stop}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-[12px] font-medium text-rose-200 transition-colors hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>{t.stop}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!canSend}
                  title={`${t.send} (Ctrl+Enter)`}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-slate-950 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 ${
                    isMuse
                      ? 'bg-gradient-to-r from-cyan-400 to-violet-400 focus-visible:ring-cyan-400'
                      : 'bg-gradient-to-r from-emerald-400 to-teal-300 focus-visible:ring-emerald-400'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{t.send}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
