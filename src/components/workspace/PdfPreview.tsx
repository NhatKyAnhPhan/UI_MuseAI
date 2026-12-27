import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { WorkspaceError, WorkspaceLoading } from './WorkspaceStatus';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPreviewProps {
  bytes: Uint8Array;
  t: Translations;
}

export function PdfPreview({ bytes, t }: PdfPreviewProps) {
  const [document, setDocument] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setDocument(null);
    setPageNumber(1);
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
    loadingTask.promise
      .then((loaded) => {
        if (!cancelled) setDocument(loaded);
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : t.pdfLoadFailed);
        }
      });
    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [bytes, t.pdfLoadFailed]);

  useEffect(() => {
    const doc = document;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    setRendering(true);

    doc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.floor(viewport.width * ratio));
        canvas.height = Math.max(1, Math.floor(viewport.height * ratio));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        renderTask = page.render({
          canvas,
          viewport,
          transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
        });
        return renderTask.promise.catch((renderError: unknown) => {
          if (!cancelled && (renderError as { name?: string })?.name !== 'RenderingCancelledException') {
            setError(renderError instanceof Error ? renderError.message : t.pdfLoadFailed);
          }
        });
      })
      .catch((pageError) => {
        if (!cancelled) {
          setError(pageError instanceof Error ? pageError.message : t.pdfLoadFailed);
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, pageNumber, scale, t.pdfLoadFailed]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [pageNumber]);

  if (error && !document) return <WorkspaceError message={error} />;
  if (!document) return <WorkspaceLoading label={t.loading} />;

  const totalPages = document.numPages;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0e131d]">
      <div className="flex h-9 shrink-0 items-center justify-center gap-2 border-b border-slate-800/70 bg-[#080c14]/80 px-3 text-[11px] text-slate-300">
        <button
          type="button"
          onClick={() => setPageNumber((prev) => Math.max(1, prev - 1))}
          disabled={pageNumber <= 1}
          aria-label={t.previousPage}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-30"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[70px] text-center font-mono tabular-nums">
          {pageNumber} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => setPageNumber((prev) => Math.min(totalPages, prev + 1))}
          disabled={pageNumber >= totalPages}
          aria-label={t.nextPage}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-30"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <span className="mx-1 h-4 w-px bg-slate-700/70" />
        <button
          type="button"
          onClick={() => setScale((prev) => Math.max(0.5, Number((prev - 0.15).toFixed(2))))}
          aria-label={t.zoomOut}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-10 text-center font-mono tabular-nums">{Math.round(scale * 100)}%</span>
        <button
          type="button"
          onClick={() => setScale((prev) => Math.min(3, Number((prev + 0.15).toFixed(2))))}
          aria-label={t.zoomIn}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto p-4">
        <div className="mx-auto flex w-fit justify-center rounded-sm bg-white shadow-[0_10px_40px_-12px_rgba(0,0,0,0.8)]">
          <canvas ref={canvasRef} className="block" />
        </div>
        {rendering && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/15">
            <span className="rounded bg-slate-950/80 px-2 py-1 text-[11px] text-slate-300">
              {t.loading}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
