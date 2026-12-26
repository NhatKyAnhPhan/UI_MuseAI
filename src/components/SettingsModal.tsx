import { Globe, X } from 'lucide-react';
import {
  isDesktopRuntime,
  type AgentSettings,
  type AppLanguage,
} from '../services/agentBridge';
import type { Translations } from '../i18n/translations';

interface SettingsModalProps {
  open: boolean;
  settings: AgentSettings;
  onUpdate: (patch: Partial<AgentSettings>) => void;
  onClose: () => void;
  t: Translations;
}

export function SettingsModal({
  open,
  settings,
  onUpdate,
  onClose,
  t,
}: SettingsModalProps) {
  if (!open) return null;

  const isDesktop = isDesktopRuntime();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700/60 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700/45 pb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-100">{t.settingsTitle}</h2>
            <p className="text-[12px] text-slate-400">
              {t.runtimeLabel}: {isDesktop ? t.runtimeDesktop : t.runtimePreview}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Language Selector (English / Tiếng Việt) */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <div>
                <div className="text-[13px] font-medium text-slate-200">{t.languageLabel}</div>
                <div className="text-[11.5px] text-slate-500">{t.languageDesc}</div>
              </div>
            </div>
            <div className="flex shrink-0 items-center rounded-md border border-slate-700/55 bg-slate-950/70 p-0.5">
              {([
                { id: 'en', label: 'English' },
                { id: 'vi', label: 'Tiếng Việt' },
              ] as Array<{ id: AppLanguage; label: string }>).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onUpdate({ language: lang.id })}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    settings.language === lang.id
                      ? 'bg-slate-800 text-cyan-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Glow Intensity */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-slate-200">{t.ambientGlowLabel}</div>
              <div className="text-[11.5px] text-slate-500">{t.ambientGlowDesc}</div>
            </div>
            <div className="flex shrink-0 items-center rounded-md border border-slate-700/55 bg-slate-950/70 p-0.5">
              {([
                { id: 'subtle', label: t.glowSubtle },
                { id: 'vivid', label: t.glowVivid },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onUpdate({ glowIntensity: item.id })}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    settings.glowIntensity === item.id
                      ? 'bg-slate-800 text-slate-100 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Auto-scroll JSONL logs */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-slate-200">{t.autoScrollLabel}</div>
              <div className="text-[11.5px] text-slate-500">{t.autoScrollDesc}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoScrollLogs}
              onClick={() => onUpdate({ autoScrollLogs: !settings.autoScrollLogs })}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                settings.autoScrollLogs ? 'bg-cyan-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  settings.autoScrollLogs ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-slate-700/40 pt-3.5 space-y-3">
            {/* Meta Muse CLI Path */}
            <div>
              <label
                htmlFor="muse-cli-path"
                className="mb-1 block text-[12px] font-medium text-slate-200"
              >
                {t.museCliLabel}
              </label>
              <input
                id="muse-cli-path"
                type="text"
                value={settings.museCliPath}
                onChange={(e) => onUpdate({ museCliPath: e.target.value })}
                className="w-full rounded-lg border border-slate-700/60 bg-slate-950/75 px-3 py-2 font-mono text-[11.5px] text-slate-200 focus:border-cyan-400/60 focus:outline-none"
              />
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
                Muse runs headless with its sandbox enabled. This UI does not show Muse's interactive approval prompts.
              </p>
            </div>

            {/* OpenCode CLI Path */}
            <div>
              <label
                htmlFor="opencode-cli-path"
                className="mb-1 block text-[12px] font-medium text-slate-200"
              >
                {t.openCodeCliLabel}
              </label>
              <input
                id="opencode-cli-path"
                type="text"
                value={settings.openCodeCliPath}
                onChange={(e) => onUpdate({ openCodeCliPath: e.target.value })}
                className="w-full rounded-lg border border-slate-700/60 bg-slate-950/75 px-3 py-2 font-mono text-[11.5px] text-slate-200 focus:border-emerald-400/60 focus:outline-none"
              />
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
                OpenCode runs with its own CLI permissions. Prompts requiring interactive approval are not surfaced here.
              </p>
            </div>

            {/* OpenCode Custom / Local Endpoint */}
            <div>
              <label
                htmlFor="opencode-endpoint"
                className="mb-1 block text-[12px] font-medium text-slate-200"
              >
                {t.openCodeEndpointLabel}
              </label>
              <input
                id="opencode-endpoint"
                type="text"
                value={settings.openCodeEndpoint}
                placeholder="http://localhost:11434/v1"
                onChange={(e) => onUpdate({ openCodeEndpoint: e.target.value })}
                className="w-full rounded-lg border border-slate-700/60 bg-slate-950/75 px-3 py-2 font-mono text-[11.5px] text-slate-200 focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="opencode-model" className="mb-1 block text-[12px] font-medium text-slate-200">
                Custom / Local Model ID
              </label>
              <input
                id="opencode-model"
                type="text"
                value={settings.openCodeModel}
                placeholder="Enter a model provided by your endpoint"
                onChange={(e) => onUpdate({ openCodeModel: e.target.value })}
                className="w-full rounded-lg border border-slate-700/60 bg-slate-950/75 px-3 py-2 font-mono text-[11.5px] text-slate-200 focus:border-emerald-400/60 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
