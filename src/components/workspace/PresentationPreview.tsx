import { useEffect, useRef, useState } from 'react';
import { init } from 'pptx-preview';
import type { Translations } from '../../i18n/translations';
import { toArrayBuffer } from '../../hooks/useFileBytes';
import { WorkspaceError, WorkspaceLoading } from './WorkspaceStatus';

interface PresentationPreviewProps {
  bytes: Uint8Array;
  t: Translations;
}

const SLIDE_WIDTH = 960;
const SLIDE_HEIGHT = 540;

export function PresentationPreview({ bytes, t }: PresentationPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const updateZoom = () => {
      const available = Math.max(320, host.clientWidth - 32);
      setZoom(Math.min(1, available / SLIDE_WIDTH));
    };
    updateZoom();
    const observer = new ResizeObserver(updateZoom);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let previewer: ReturnType<typeof init> | null = null;
    setLoading(true);
    setError(null);
    container.innerHTML = '';
    try {
      previewer = init(container, {
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        mode: 'list',
      });
      previewer
        .preview(toArrayBuffer(bytes))
        .then(() => {
          if (!cancelled) setLoading(false);
        })
        .catch((previewError: unknown) => {
          if (!cancelled) {
            setLoading(false);
            setError(previewError instanceof Error ? previewError.message : t.presentationLoadFailed);
          }
        });
    } catch (previewError) {
      setLoading(false);
      setError(previewError instanceof Error ? previewError.message : t.presentationLoadFailed);
    }
    return () => {
      cancelled = true;
      try {
        previewer?.destroy();
      } catch {
        // Ignore cleanup errors from the preview library
      }
      container.innerHTML = '';
    };
  }, [bytes, t.presentationLoadFailed]);

  if (error) return <WorkspaceError message={error} />;

  return (
    <div ref={hostRef} className="relative h-full min-h-0 overflow-auto bg-[#141923] p-4">
      {loading && (
        <div className="absolute inset-0 z-10 bg-[#141923]">
          <WorkspaceLoading label={t.loading} />
        </div>
      )}
      <div className="mx-auto w-fit" style={{ zoom }}>
        <div ref={containerRef} className="pptx-preview-host" />
      </div>
    </div>
  );
}
