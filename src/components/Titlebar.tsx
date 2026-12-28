import { useState } from 'react';
import {
  Code2,
  Cpu,
  FolderOpen,
  MessageSquare,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Server,
  Settings,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  formatTokenCount,
  formatUsd,
  type AgentEngine,
  type AgentMode,
  type OpenCodeStatus,
  type TokenUsage,
} from '../services/agentBridge';
import type { Translations } from '../i18n/translations';
import { shortenPath } from '../utils/formatters';
import { MuseLogo } from './MuseLogo';

export type MainView = 'chat' | 'workspace';

interface TitlebarProps {
  workspace: string;
  onSelectWorkspace: () => void;
  onOpenWorkspace: () => void;
  activeView: MainView;
  onViewChange: (view: MainView) => void;
  engine: AgentEngine;
  onEngineChange: (engine: AgentEngine) => void;
  openCodeModel: string;
  onOpenCodeModelChange: (model: string) => void;
  openCodeCliPath: string;
  mode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
  usage: TokenUsage | null;
  openCodeStatus: OpenCodeStatus;
  isRefreshingStatus: boolean;
  onRefreshStatus: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenSettings: () => void;
  t: Translations;
}

export function Titlebar({
  workspace,
  onSelectWorkspace,
  onOpenWorkspace,
  activeView,
  onViewChange,
  engine,
  onEngineChange,
  openCodeModel,
  onOpenCodeModelChange,
  openCodeCliPath,
  mode,
  onModeChange,
  usage,
  openCodeStatus,
  isRefreshingStatus,
  onRefreshStatus,
  sidebarOpen,
  onToggleSidebar,
  inspectorOpen,
  onToggleInspector,
  onOpenSettings,
  t,
}: TitlebarProps) {
  const isMuse = engine === 'muse';
  const topHairline = isMuse
    ? 'from-cyan-400/30 via-violet-400/35 to-cyan-400/20'
    : 'from-emerald-400/30 via-slate-400/30 to-emerald-400/20';

  const accentIconCls = isMuse ? 'text-cyan-300' : 'text-emerald-300';
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelLoadError, setModelLoadError] = useState<string | null>(null);
  const [modelDraft, setModelDraft] = useState(openCodeModel);

  const loadOpenCodeModels = async () => {
    setIsLoadingModels(true);
    setModelLoadError(null);
    try {
      const { agentBridge } = await import('../services/agentBridge');
      const models = await agentBridge.listOpenCodeModels(openCodeCliPath, workspace);
      setAvailableModels(models);
      if (models.length === 0) setModelLoadError('OpenCode không trả về model nào. Kiểm tra đăng nhập provider bằng opencode auth list.');
    } catch (error) {
      setModelLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsLoadingModels(false);
    }
  };

  return (
    <header className="glass-panel relative z-20 flex h-12 shrink-0 items-center justify-between gap-2.5 border-b border-slate-700/35 px-3 select-none">
      {/* Subtle engine-adaptive bottom hairline glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r transition-all duration-300 ${topHairline}`}
      />

      {/* Left: Sidebar Toggle, Brand & Workspace Picker */}
      <div className="flex min-w-0 items-center gap-2">
        {activeView === 'chat' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? t.collapseSidebar : t.expandSidebar}
            aria-label={sidebarOpen ? t.collapseSidebar : t.expandSidebar}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              sidebarOpen ? accentIconCls : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}

        <div className="flex shrink-0 items-center gap-2 pr-0.5">
          <MuseLogo className="h-6 w-6 shrink-0" />
          <span className="whitespace-nowrap text-[14px] font-semibold tracking-tight text-slate-100">
            Muse Studio
          </span>
        </div>

        <div className="hidden h-4 w-px bg-slate-700/60 md:block" aria-hidden="true" />

        <div className="hidden min-w-0 items-center gap-1 md:flex">
          <button
            type="button"
            onClick={onSelectWorkspace}
            title={`${workspace} — ${t.browseFolder}`}
            className={`group flex max-w-[200px] items-center gap-1.5 rounded-md border border-slate-700/50 bg-slate-900/55 px-2 py-1 text-left transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              isMuse ? 'hover:border-cyan-400/40' : 'hover:border-emerald-400/40'
            }`}
          >
            <FolderOpen className={`h-3.5 w-3.5 shrink-0 ${isMuse ? 'text-cyan-400/90' : 'text-emerald-400/90'}`} />
            <span className="truncate font-mono text-[11px] text-slate-300 group-hover:text-slate-100">
              {shortenPath(workspace)}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenWorkspace}
            title={workspace ? 'Open project folder in File Explorer' : t.browseFolder}
            aria-label={t.browseFolder}
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              isMuse ? 'hover:text-cyan-300' : 'hover:text-emerald-300'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Main view switcher: Chat ↔ Workspace (code viewer, preview, terminal) */}
        <div
          role="tablist"
          aria-label="Main view"
          className="ml-0.5 flex shrink-0 items-center rounded-lg border border-slate-700/55 bg-slate-950/70 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'chat'}
            onClick={() => onViewChange('chat')}
            title={t.tabChat}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 ${
              activeView === 'chat'
                ? isMuse
                  ? 'bg-gradient-to-r from-cyan-500/22 to-violet-500/25 text-cyan-200 shadow-sm ring-1 ring-inset ring-cyan-400/35 focus-visible:ring-cyan-400'
                  : 'bg-gradient-to-r from-emerald-500/22 to-slate-600/35 text-emerald-200 shadow-sm ring-1 ring-inset ring-emerald-400/35 focus-visible:ring-emerald-400'
                : 'text-slate-400 hover:text-slate-200 focus-visible:ring-slate-400'
            }`}
          >
            <MessageSquare className="h-3 w-3" />
            <span className="hidden sm:inline">{t.tabChat}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'workspace'}
            onClick={() => onViewChange('workspace')}
            title={t.tabWorkspace}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 ${
              activeView === 'workspace'
                ? isMuse
                  ? 'bg-gradient-to-r from-cyan-500/22 to-violet-500/25 text-cyan-200 shadow-sm ring-1 ring-inset ring-cyan-400/35 focus-visible:ring-cyan-400'
                  : 'bg-gradient-to-r from-emerald-500/22 to-slate-600/35 text-emerald-200 shadow-sm ring-1 ring-inset ring-emerald-400/35 focus-visible:ring-emerald-400'
                : 'text-slate-400 hover:text-slate-200 focus-visible:ring-slate-400'
            }`}
          >
            <Code2 className="h-3 w-3" />
            <span className="hidden sm:inline">{t.tabWorkspace}</span>
          </button>
        </div>
      </div>

      {/* Right: Status Widget + Engine Switcher + Mode Toggle + Settings + Inspector */}
      <div className="flex shrink-0 items-center gap-2">
        {/* CLI-reported usage for Muse and model/cost telemetry for OpenCode */}
        {isMuse ? (
          <button
            type="button"
            onClick={onRefreshStatus}
            title="Actual token usage reported by Muse Code. Subscription quota is not estimated here."
            className="hidden items-center gap-2 rounded-md border border-slate-700/45 bg-slate-900/55 px-2.5 py-1 transition-colors hover:border-cyan-400/40 hover:bg-slate-800/65 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 xl:flex"
          >
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] leading-none tabular-nums">
                <span className="text-slate-200">{usage ? formatTokenCount(usage.used) : '—'}</span>
                <span className="text-slate-500">{usage ? 'actual tokens this turn' : 'no Muse usage reported'}</span>
              </div>
              <div className="h-1 w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-300"
                  style={{ width: usage ? '100%' : '0%' }}
                />
              </div>
            </div>
            <RefreshCw
              className={`h-3 w-3 shrink-0 text-slate-400 ${
                isRefreshingStatus ? 'animate-spin text-cyan-400' : ''
              }`}
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={onRefreshStatus}
            title={t.openCodeCostTooltip}
            className="hidden items-center gap-2 rounded-md border border-emerald-500/25 bg-slate-900/60 px-2.5 py-1 transition-colors hover:border-emerald-400/45 hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 xl:flex"
          >
            <div className="flex flex-col items-start gap-0.5 leading-none">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-slate-200">
                <Cpu className="h-2.5 w-2.5 text-emerald-400" />
                <span>{openCodeStatus.model ?? 'OpenCode · no usage yet'}</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                <span>{openCodeStatus.provider ?? 'CLI-reported telemetry'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">
                  {openCodeStatus.reportedCostUsd === null
                    ? 'cost unavailable'
                    : `${formatUsd(openCodeStatus.reportedCostUsd)} CLI-reported`}
                </span>
              </div>
            </div>
            <RefreshCw
              className={`h-3 w-3 shrink-0 text-slate-400 ${
                isRefreshingStatus ? 'animate-spin text-emerald-400' : ''
              }`}
            />
          </button>
        )}

        {/* Dual-Engine Segmented Switcher */}
        <div
          role="group"
          aria-label="CLI engine selector"
          className="flex shrink-0 items-center rounded-full border border-slate-700/60 bg-slate-950/75 p-0.5"
        >
          <button
            type="button"
            onClick={() => onEngineChange('muse')}
            title="Meta Muse Code CLI"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
              isMuse
                ? 'bg-gradient-to-r from-cyan-500/22 to-violet-500/25 text-cyan-200 shadow-sm ring-1 ring-inset ring-cyan-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>{t.museEngine}</span>
          </button>
          <button
            type="button"
            onClick={() => onEngineChange('opencode')}
            title="OpenCode CLI"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
              !isMuse
                ? 'bg-gradient-to-r from-emerald-500/22 to-slate-600/35 text-emerald-200 shadow-sm ring-1 ring-inset ring-emerald-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3 w-3" />
            <span>{t.openCodeEngine}</span>
          </button>
        </div>

        {!isMuse && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => { const nextOpen = !modelPickerOpen; setModelPickerOpen(nextOpen); if (nextOpen) void loadOpenCodeModels(); }}
              aria-expanded={modelPickerOpen}
              title="Chọn model OpenCode"
              className="inline-flex max-w-44 items-center gap-1.5 rounded-md border border-emerald-500/30 bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-slate-800/70"
            >
              <Cpu className="h-3 w-3 shrink-0" />
              <span className="truncate">{openCodeModel || 'Chọn model'}</span>
            </button>
            {modelPickerOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-lg border border-emerald-500/30 bg-slate-950 p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-medium text-slate-300">Chọn model OpenCode</div>
                  <button type="button" onClick={() => void loadOpenCodeModels()} disabled={isLoadingModels} className="text-[10px] text-emerald-300 hover:text-emerald-100 disabled:opacity-50">{isLoadingModels ? 'Đang tải…' : 'Làm mới'}</button>
                </div>
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {availableModels.map((model) => (
                    <button key={model} type="button" onClick={() => { onOpenCodeModelChange(model); setModelPickerOpen(false); }} className={`block w-full truncate rounded px-2.5 py-2 text-left font-mono text-[11px] hover:bg-emerald-500/15 ${openCodeModel === model ? 'bg-emerald-500/10 text-emerald-200' : 'text-slate-300'}`}>{model}</button>
                  ))}
                  {isLoadingModels && <div className="px-2 py-3 text-[11px] text-slate-400">Đang tải danh sách model…</div>}
                  {!isLoadingModels && modelLoadError && <div className="whitespace-pre-wrap px-2 py-2 text-[10.5px] leading-relaxed text-rose-300">{modelLoadError}</div>}
                </div>
                <button type="button" onClick={() => { onOpenCodeModelChange(''); setModelPickerOpen(false); }} className="mt-2 w-full rounded border border-slate-700 px-2 py-1.5 text-[10.5px] text-slate-400 hover:bg-slate-800 hover:text-slate-200">Dùng model mặc định OpenCode</button>
              </div>
            )}
            {false && modelPickerOpen && (
              <div className="hidden absolute right-0 top-full z-40 mt-2 w-72 rounded-lg border border-emerald-500/30 bg-slate-950 p-3 shadow-2xl">
                <label htmlFor="titlebar-opencode-model" className="mb-1.5 block text-[11px] font-medium text-slate-300">OpenCode model</label>
                <input
                  id="titlebar-opencode-model"
                  autoFocus
                  value={modelDraft}
                  onChange={(event) => setModelDraft(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter') { onOpenCodeModelChange(modelDraft.trim()); setModelPickerOpen(false); } if (event.key === 'Escape') setModelPickerOpen(false); }}
                  placeholder="provider/model, e.g. opencode/..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono text-[11px] text-slate-100 outline-none focus:border-emerald-400"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500">Để trống để dùng model mặc định</span>
                  <button type="button" onClick={() => { onOpenCodeModelChange(modelDraft.trim()); setModelPickerOpen(false); }} className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/30">Áp dụng</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Engine-Aware Mode Segmented Toggle */}
        <div
          role="group"
          aria-label="Model mode"
          className="hidden shrink-0 items-center rounded-md border border-slate-700/55 bg-slate-950/70 p-0.5 sm:flex"
        >
          {isMuse ? (
            <>
              <button
                type="button"
                onClick={() => onModeChange('fast')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === 'fast'
                    ? 'bg-slate-800/95 text-cyan-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="h-3 w-3" />
                <span>{t.modeFast}</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange('wonder_full')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === 'wonder_full'
                    ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/25 text-slate-100 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="h-3 w-3 text-violet-300" />
                <span className="hidden lg:inline">{t.modeWonderFull}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onModeChange('default')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === 'default'
                    ? 'bg-slate-800/95 text-emerald-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="h-3 w-3" />
                <span>{t.modeDefault}</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange('custom_local')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === 'custom_local'
                    ? 'bg-emerald-500/20 text-emerald-200 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Server className="h-3 w-3" />
                <span className="hidden lg:inline">{t.modeCustomLocal}</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title={t.settings}
          aria-label={t.settings}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400"
        >
          <Settings className="h-4 w-4" />
        </button>

        {activeView === 'chat' && (
          <button
            type="button"
            onClick={onToggleInspector}
            title={inspectorOpen ? t.hideInspector : t.showInspector}
            aria-label={inspectorOpen ? t.hideInspector : t.showInspector}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              inspectorOpen ? accentIconCls : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </header>
  );
}
