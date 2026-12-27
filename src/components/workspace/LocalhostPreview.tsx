import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
} from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { agentBridge } from '../../services/agentBridge';

const STORAGE_KEY = 'muse_studio_preview_url';
const QUICK_PORTS = [3000, 5173, 8080, 8000, 4000, 5000];

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function loadSavedUrl(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeUrl(saved) ?? '';
  } catch {
    // Ignore storage errors
  }
  return '';
}

interface LocalhostPreviewProps {
  t: Translations;
  showToast: (message: string) => void;
}

export function LocalhostPreview({ t, showToast }: LocalhostPreviewProps) {
  const savedUrl = useMemo(loadSavedUrl, []);
  const [urlInput, setUrlInput] = useState(savedUrl || 'http://localhost:3000');
  const [committedUrl, setCommittedUrl] = useState(savedUrl);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [device, setDevice] = useState<DeviceMode>('desktop');

  const commitUrl = (raw: string) => {
    const normalized = normalizeUrl(raw);
    if (!normalized) {
      showToast(t.previewInvalidUrl);
      return;
    }
    setUrlInput(normalized);
    setCommittedUrl(normalized);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  };

  const reload = () => {
    if (!committedUrl) return;
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  const openInBrowser = async () => {
    if (!committedUrl) return;
    try {
      await agentBridge.openExternalUrl(committedUrl);
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  const frameWidthClass =
    device === 'tablet' ? 'w-[768px] max-w-full' : device === 'mobile' ? 'w-[390px] max-w-full' : 'w-full';

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0e131d]">
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-slate-800/70 bg-[#080c14]/90 px-2.5">
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            commitUrl(urlInput);
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-slate-700/60 bg-slate-900/70 px-2 py-1 focus-within:border-cyan-400/50">
            <Globe className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <input
              value={urlInput}
              onChange={(event) => setUrlInput(event.target.value)}
              placeholder={t.previewUrlPlaceholder}
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent font-mono text-[11.5px] text-slate-200 placeholder:text-slate-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-md border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25"
          >
            {t.previewGo}
          </button>
        </form>

        <button
          type="button"
          onClick={reload}
          disabled={!committedUrl}
          title={t.previewReload}
          aria-label={t.previewReload}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-30"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={openInBrowser}
          disabled={!committedUrl}
          title={t.previewOpenBrowser}
          aria-label={t.previewOpenBrowser}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-30"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </button>

        <div className="hidden shrink-0 items-center rounded-md border border-slate-700/55 bg-slate-950/70 p-0.5 sm:flex">
          {(
            [
              { id: 'desktop' as const, icon: Monitor, label: t.deviceDesktop },
              { id: 'tablet' as const, icon: Tablet, label: t.deviceTablet },
              { id: 'mobile' as const, icon: Smartphone, label: t.deviceMobile },
            ]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDevice(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`inline-flex h-6 w-6 items-center justify-center rounded transition-colors ${
                  device === item.id
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3 w-3" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 justify-center overflow-hidden bg-[#0a0e16]">
        {!committedUrl ? (
          <div className="flex max-w-md flex-col items-center justify-center px-6 text-center">
            <Globe className="mb-3 h-9 w-9 text-slate-600" />
            <div className="text-[14px] font-medium text-slate-200">{t.previewEmptyTitle}</div>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{t.previewEmptyDesc}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-1.5">
              {QUICK_PORTS.map((port) => (
                <button
                  key={port}
                  type="button"
                  onClick={() => commitUrl(`http://localhost:${port}`)}
                  className="rounded-md border border-slate-700/60 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-cyan-400/45 hover:text-cyan-200"
                >
                  localhost:{port}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={`relative h-full ${frameWidthClass} bg-white shadow-[0_0_40px_-16px_rgba(0,0,0,0.9)]`}>
            {loading && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/60">
                <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
              </div>
            )}
            <iframe
              key={`${committedUrl}-${reloadKey}`}
              src={committedUrl}
              title={t.previewTabTitle}
              onLoad={() => setLoading(false)}
              className="h-full w-full border-0 bg-white"
              allow="clipboard-read; clipboard-write; fullscreen"
            />
          </div>
        )}
      </div>
    </div>
  );
}
