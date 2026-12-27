import { useEffect, useMemo, useState, type ReactNode } from 'react';
import mammoth from 'mammoth';
import { Code2, ExternalLink, FileQuestion } from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { agentBridge } from '../../services/agentBridge';
import { toArrayBuffer, useBlobUrl, useFileBytes } from '../../hooks/useFileBytes';
import { getFileTypeInfo, mimeForFile, type FileTypeInfo } from '../../utils/fileTypes';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { FileGlyph } from './FileGlyph';
import { PdfPreview } from './PdfPreview';
import { PresentationPreview } from './PresentationPreview';
import { SpreadsheetPreview } from './SpreadsheetPreview';
import { WorkspaceError, WorkspaceLoading } from './WorkspaceStatus';

interface DocumentPreviewProps {
  workspace: string;
  filePath: string;
  fileName: string;
  t: Translations;
  showToast: (message: string) => void;
  onOpenAsCode?: (filePath: string) => void;
}

interface PreviewShellProps {
  workspace: string;
  filePath: string;
  fileName: string;
  info: FileTypeInfo;
  t: Translations;
  showToast: (message: string) => void;
  onOpenAsCode?: () => void;
  children: ReactNode;
}

function PreviewShell({
  workspace,
  filePath,
  fileName,
  info,
  t,
  showToast,
  onOpenAsCode,
  children,
}: PreviewShellProps) {
  const openExternally = async () => {
    try {
      await agentBridge.openWorkspacePath(workspace, filePath);
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0b0f17]">
      <div className="flex h-8 shrink-0 items-center justify-between gap-3 border-b border-slate-800/70 bg-[#080c14]/80 px-3">
        <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-slate-300">
          <FileGlyph name={fileName} className="h-3.5 w-3.5" />
          <span className="truncate font-mono text-slate-300" title={filePath}>
            {filePath}
          </span>
          <span className="shrink-0 rounded border border-slate-700/70 px-1.5 py-px font-mono text-[9.5px] text-slate-400">
            {info.label}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onOpenAsCode && (
            <button
              type="button"
              onClick={onOpenAsCode}
              title={t.viewSource}
              className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10.5px] text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
            >
              <Code2 className="h-3 w-3" />
              <span>{t.viewSource}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openExternally}
            title={t.openExternally}
            className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10.5px] text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
          >
            <ExternalLink className="h-3 w-3" />
            <span>{t.openExternally}</span>
          </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

function ImageBody({ workspace, filePath, fileName, t }: { workspace: string; filePath: string; fileName: string; t: Translations }) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  const url = useBlobUrl(bytes, mimeForFile(fileName));

  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (!url) return <WorkspaceLoading label={t.loading} />;

  return (
    <div className="image-checkerboard flex h-full items-center justify-center overflow-auto p-5">
      <img
        src={url}
        alt={fileName}
        className="h-auto max-w-full rounded-md object-contain shadow-[0_12px_45px_-15px_rgba(0,0,0,0.85)]"
      />
    </div>
  );
}

function MediaBody({
  workspace,
  filePath,
  fileName,
  t,
  kind,
}: {
  workspace: string;
  filePath: string;
  fileName: string;
  t: Translations;
  kind: 'audio' | 'video';
}) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  const url = useBlobUrl(bytes, mimeForFile(fileName));

  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (!url) return <WorkspaceLoading label={t.loading} />;

  if (kind === 'audio') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#0e131d] p-6">
        <div className="font-mono text-[12px] text-slate-400">{fileName}</div>
        <audio controls src={url} className="w-full max-w-xl" />
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center overflow-auto bg-black p-3">
      <video controls src={url} className="max-h-full max-w-full rounded-md" />
    </div>
  );
}

function PdfBody({ workspace, filePath, t }: { workspace: string; filePath: string; t: Translations }) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (!bytes) return <WorkspaceLoading label={t.loading} />;
  return <PdfPreview bytes={bytes} t={t} />;
}

function SpreadsheetBody({
  workspace,
  filePath,
  fileName,
  t,
}: {
  workspace: string;
  filePath: string;
  fileName: string;
  t: Translations;
}) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (!bytes) return <WorkspaceLoading label={t.loading} />;
  return <SpreadsheetPreview bytes={bytes} fileName={fileName} t={t} />;
}

function PresentationBody({ workspace, filePath, t }: { workspace: string; filePath: string; t: Translations }) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (!bytes) return <WorkspaceLoading label={t.loading} />;
  return <PresentationPreview bytes={bytes} t={t} />;
}

function MarkdownBody({ workspace, filePath, t }: { workspace: string; filePath: string; t: Translations }) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);

  const text = useMemo(() => {
    if (!bytes) return '';
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '');
  }, [bytes]);

  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;

  return (
    <div className="h-full overflow-auto bg-[#0b0f17] p-5 sm:p-7">
      <div className="mx-auto max-w-3xl">
        <MarkdownRenderer content={text} />
      </div>
    </div>
  );
}

function DocxBody({ workspace, filePath, t }: { workspace: string; filePath: string; t: Translations }) {
  const { loading, bytes, error } = useFileBytes(workspace, filePath);
  const [html, setHtml] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  useEffect(() => {
    if (!bytes) return;
    let cancelled = false;
    setHtml(null);
    setDocError(null);
    mammoth
      .convertToHtml({ arrayBuffer: toArrayBuffer(bytes) })
      .then((result) => {
        if (!cancelled) setHtml(result.value);
      })
      .catch((convertError: unknown) => {
        if (!cancelled) {
          setDocError(convertError instanceof Error ? convertError.message : t.documentLoadFailed);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bytes, t.documentLoadFailed]);

  if (loading) return <WorkspaceLoading label={t.loading} />;
  if (error) return <WorkspaceError message={error} />;
  if (docError) return <WorkspaceError message={docError} />;
  if (html === null) return <WorkspaceLoading label={t.loading} />;

  return (
    <div className="h-full overflow-auto bg-[#0e131d] p-5">
      <div
        className="docx-preview mx-auto max-w-3xl rounded-lg bg-white p-8 text-[13.5px] leading-relaxed text-slate-800 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

function UnsupportedBody({ info, t }: { info: FileTypeInfo; t: Translations }) {
  const isLegacyOffice = info.category === 'legacy-office';
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <FileQuestion className="mb-3 h-9 w-9 text-slate-600" />
      <div className="text-[13px] font-medium text-slate-300">
        {isLegacyOffice ? t.legacyOfficeTitle : t.unsupportedPreviewTitle}
      </div>
      <p className="mt-2 max-w-md text-[12px] leading-relaxed text-slate-500">
        {isLegacyOffice ? t.legacyOfficeHint : t.unsupportedPreview}
      </p>
    </div>
  );
}

export function DocumentPreview({
  workspace,
  filePath,
  fileName,
  t,
  showToast,
  onOpenAsCode,
}: DocumentPreviewProps) {
  const info = getFileTypeInfo(fileName);
  const fileBase = fileName.split(/[\\/]/).pop() || fileName;

  let body: ReactNode;
  switch (info.category) {
    case 'image':
      body = <ImageBody workspace={workspace} filePath={filePath} fileName={fileName} t={t} />;
      break;
    case 'audio':
      body = <MediaBody workspace={workspace} filePath={filePath} fileName={fileName} t={t} kind="audio" />;
      break;
    case 'video':
      body = <MediaBody workspace={workspace} filePath={filePath} fileName={fileName} t={t} kind="video" />;
      break;
    case 'pdf':
      body = <PdfBody workspace={workspace} filePath={filePath} t={t} />;
      break;
    case 'spreadsheet':
      body = (
        <SpreadsheetBody workspace={workspace} filePath={filePath} fileName={fileName} t={t} />
      );
      break;
    case 'presentation':
      body = <PresentationBody workspace={workspace} filePath={filePath} t={t} />;
      break;
    case 'markdown':
      body = <MarkdownBody workspace={workspace} filePath={filePath} t={t} />;
      break;
    case 'word':
      body = <DocxBody workspace={workspace} filePath={filePath} t={t} />;
      break;
    default:
      body = <UnsupportedBody info={info} t={t} />;
      break;
  }

  return (
    <PreviewShell
      workspace={workspace}
      filePath={filePath}
      fileName={fileName || fileBase}
      info={info}
      t={t}
      showToast={showToast}
      onOpenAsCode={onOpenAsCode && info.category === 'markdown' ? () => onOpenAsCode(filePath) : undefined}
    >
      {body}
    </PreviewShell>
  );
}
