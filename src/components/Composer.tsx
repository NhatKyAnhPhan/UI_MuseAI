import React, { useEffect, useRef, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { Image as ImageIcon, Paperclip, Send, Square, X } from 'lucide-react';
import type { AgentEngine, ExecutionStatus } from '../services/agentBridge';
import type { Translations } from '../i18n/translations';
import { fileBaseName, isImagePath } from '../utils/formatters';

interface ComposerProps {
  engine: AgentEngine;
  status: ExecutionStatus;
  onSend: (prompt: string, attachments: string[]) => void;
  onStop: () => void;
  onPickAttachments: () => Promise<string[]>;
  onSaveImage: (data: Uint8Array) => Promise<string>;
  onAttachmentError: (message: string) => void;
  workspace: string;
  t: Translations;
}

export function Composer({
  engine,
  status,
  onSend,
  onStop,
  onPickAttachments,
  onSaveImage,
  onAttachmentError,
  workspace,
  t,
}: ComposerProps) {
  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isMuse = engine === 'muse';

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  // Desktop file drops are delivered by Tauri's native drag-drop events,
  // which include the local file paths. HTML5 drag events are used in browser preview.
  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type === 'enter') {
          if (payload.paths.some(isImagePath)) setIsDragOver(true);
        } else if (payload.type === 'leave') {
          setIsDragOver(false);
        } else if (payload.type === 'drop') {
          setIsDragOver(false);
          const imagePaths = payload.paths.filter(isImagePath);
          if (imagePaths.length > 0) {
            setAttachments((prev) => Array.from(new Set([...prev, ...imagePaths])));
          }
        }
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch(() => {
        // Ignore drag-drop listener failures in restricted runtimes
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const addImageFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setIsSavingImage(true);
    try {
      const paths = await Promise.all(
        files.map(async (file) => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          return onSaveImage(bytes);
        })
      );
      setAttachments((prev) => Array.from(new Set([...prev, ...paths])));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      onAttachmentError(`${t.imageSaveFailed}: ${detail}`);
    } finally {
      setIsSavingImage(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const clipboard = e.clipboardData;
    if (!clipboard) return;
    const images: File[] = [];
    if (clipboard.items && clipboard.items.length > 0) {
      for (const item of Array.from(clipboard.items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) images.push(file);
        }
      }
    }
    if (images.length === 0 && clipboard.files) {
      for (const file of Array.from(clipboard.files)) {
        if (file.type.startsWith('image/')) images.push(file);
      }
    }
    if (images.length === 0) return;
    e.preventDefault();
    void addImageFiles(images);
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    setIsDragOver(false);
    const imageFiles = Array.from(e.dataTransfer.files).filter((file) =>
      file.type.startsWith('image/')
    );
    if (imageFiles.length > 0) {
      void addImageFiles(imageFiles);
    }
  };

  const isWaiting = status === 'waiting_approval';
  const isRunning = status === 'running' || isWaiting;
  const canSend = value.trim().length > 0 && !!workspace && !isRunning;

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

  const statusText = isWaiting
    ? t.statusWaiting
    : status === 'running'
      ? t.statusRunning
      : t.statusIdle;

  const statusColor = isWaiting
    ? 'text-amber-300'
    : status === 'running'
      ? isMuse
        ? 'text-cyan-300'
        : 'text-emerald-300'
      : 'text-slate-500';

  const projectName = workspace.split(/[\\/]/).pop() || 'project';
  const engineLabel = isMuse ? 'Meta Muse Code CLI' : 'OpenCode CLI';

  return (
    <div className="shrink-0 border-t border-slate-700/30 bg-[#070a10]/70 px-4 pb-4 pt-3 backdrop-blur-md">
      <div className="mx-auto max-w-4xl">
        <div
          onPaste={handlePaste}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`glass-surface relative overflow-hidden rounded-xl border transition-colors ${
            isDragOver
              ? isMuse
                ? 'border-cyan-400/80'
                : 'border-emerald-400/80'
              : `border-slate-700/60 ${
                  isMuse
                    ? 'focus-within:border-cyan-400/55 focus-within:shadow-[0_0_24px_-12px_rgba(34,211,238,0.45)]'
                    : 'focus-within:border-emerald-400/55 focus-within:shadow-[0_0_24px_-12px_rgba(52,211,153,0.42)]'
                }`
          }`}
        >
          {isDragOver && (
            <div
              className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl border-2 border-dashed bg-slate-950/80 text-[12px] font-medium backdrop-blur-sm ${
                isMuse ? 'border-cyan-400/70 text-cyan-200' : 'border-emerald-400/70 text-emerald-200'
              }`}
            >
              <ImageIcon className="mr-2 h-4 w-4" />
              {t.dropImageHint}
            </div>
          )}

          {(attachments.length > 0 || isSavingImage) && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 px-3 pt-2.5 pb-2">
              {isSavingImage && (
                <span className="inline-flex items-center gap-1.5 rounded bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-400" />
                  {t.imageSaving}
                </span>
              )}
              {attachments.map((file) => {
                const isImage = isImagePath(file);
                return (
                  <span
                    key={file}
                    title={file}
                    className={`inline-flex items-center gap-1.5 rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] ${
                      isMuse ? 'text-cyan-200' : 'text-emerald-200'
                    }`}
                  >
                    {isImage ? <ImageIcon className="h-3 w-3 shrink-0" /> : <Paperclip className="h-3 w-3 shrink-0" />}
                    <span className="max-w-[180px] truncate">{fileBaseName(file)}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((f) => f !== file))}
                      aria-label={`Remove ${file}`}
                      className="text-slate-400 hover:text-slate-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.placeholderPrefix + ' ' + engineLabel + ' (' + projectName + ')...'}
            className="block max-h-[180px] min-h-[46px] w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />

          <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const paths = await onPickAttachments();
                  setAttachments((prev) => Array.from(new Set([...prev, ...paths])));
                }}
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
                      isWaiting
                        ? 'animate-pulse bg-amber-400'
                        : status === 'running'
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
