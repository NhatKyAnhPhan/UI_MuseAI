import { useMemo, useState } from 'react';
import { Check, Copy, WrapText } from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { useFileBytes } from '../../hooks/useFileBytes';
import { getFileTypeInfo, looksBinary } from '../../utils/fileTypes';
import { highlightToLines } from '../../utils/highlight';
import { WorkspaceError, WorkspaceLoading } from './WorkspaceStatus';

interface CodeViewerProps {
  workspace: string;
  filePath: string;
  fileName: string;
  t: Translations;
}

const MAX_RENDERED_LINES = 20_000;

export function CodeViewer({ workspace, filePath, fileName, t }: CodeViewerProps) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);

  const info = getFileTypeInfo(fileName);

  const decoded = useMemo(() => {
    if (!bytes) return { text: '', binary: false };
    if (looksBinary(bytes)) return { text: '', binary: true };
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '');
    return { text, binary: false };
  }, [bytes]);

  const rendered = useMemo(() => {
    if (!decoded.text) return { lines: [] as string[], text: '', lineCount: 0, truncated: false };
    const text = decoded.text;
    const allLines = text.split('\n');
    const previewText = allLines.length > MAX_RENDERED_LINES
      ? allLines.slice(0, MAX_RENDERED_LINES).join('\n')
      : text;
    return {
      lines: highlightToLines(previewText, info.language),
      text,
      lineCount: allLines.length,
      truncated: allLines.length > MAX_RENDERED_LINES,
    };
  }, [decoded.text, info.language]);

  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (decoded.binary) return <WorkspaceError message={t.binaryFile} />;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rendered.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0b0f17]">
      <div className="flex h-8 shrink-0 items-center justify-between gap-3 border-b border-slate-800/70 bg-[#080c14]/80 px-3">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-slate-500">
          <span className="truncate font-mono text-slate-400">{filePath}</span>
          <span className="shrink-0 rounded border border-slate-700/70 px-1.5 py-px font-mono text-[9.5px] uppercase text-slate-400">
            {info.label}
          </span>
          <span className="shrink-0 tabular-nums">
            {rendered.lineCount.toLocaleString()} {t.linesLabel}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setWrap((prev) => !prev)}
            title={t.wordWrap}
            aria-label={t.wordWrap}
            className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              wrap ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title={t.copyCode}
            aria-label={t.copyCode}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className={`py-3 font-mono text-[12.5px] leading-[20px] ${wrap ? 'min-w-full' : 'min-w-max'}`}>
          {rendered.lines.map((line, index) => (
            <div key={index} className="flex">
              <span className="sticky left-0 z-[1] w-12 shrink-0 select-none bg-[#0b0f17] pr-3 text-right text-[11px] leading-[20px] text-slate-600">
                {index + 1}
              </span>
              <code
                className={`min-w-0 flex-1 pr-6 text-slate-200 ${
                  wrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
                }`}
                dangerouslySetInnerHTML={{ __html: line || ' ' }}
              />
            </div>
          ))}
          {rendered.truncated && (
            <div className="px-4 py-3 text-[11.5px] text-amber-300/90">
              {t.fileTruncated}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
