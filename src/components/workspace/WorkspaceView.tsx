import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  Code2,
  FolderOpen,
  Globe,
  PanelLeft,
  RefreshCw,
  SquareTerminal,
  X,
} from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import type { AgentEngine, DirectoryEntry } from '../../services/agentBridge';
import { fileBaseName, shortenPath } from '../../utils/formatters';
import { getFileTypeInfo } from '../../utils/fileTypes';
import { CodeViewer } from './CodeViewer';
import { DocumentPreview } from './DocumentPreview';
import { FileExplorer } from './FileExplorer';
import { FileGlyph } from './FileGlyph';
import { LocalhostPreview } from './LocalhostPreview';
import { TerminalPanel } from './TerminalPanel';

interface WorkspaceViewProps {
  workspace: string;
  engine: AgentEngine;
  t: Translations;
  onSelectWorkspace: () => void;
  showToast: (message: string) => void;
}

type WorkspaceTabKind = 'code' | 'document' | 'preview';

interface WorkspaceTab {
  id: string;
  kind: WorkspaceTabKind;
  title: string;
  path?: string;
}

const PREVIEW_TAB_ID = 'preview';

export function WorkspaceView({
  workspace,
  engine,
  t,
  onSelectWorkspace,
  showToast,
}: WorkspaceViewProps) {
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [terminalHeight, setTerminalHeight] = useState(230);
  const [treeRefresh, setTreeRefresh] = useState(0);
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);

  const isMuse = engine === 'muse';
  const accentText = isMuse ? 'text-cyan-300' : 'text-emerald-300';
  const accentBorder = isMuse ? 'hover:border-cyan-400/45' : 'hover:border-emerald-400/45';
  const accentButton = isMuse
    ? 'bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950'
    : 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950';

  useEffect(() => {
    setOpenTabs([]);
    setActiveTabId(null);
  }, [workspace]);

  const openFile = (entry: DirectoryEntry) => {
    const category = getFileTypeInfo(entry.name).category;
    const kind: WorkspaceTabKind = category === 'code' ? 'code' : 'document';
    const id = `${kind}:${entry.path}`;
    setOpenTabs((prev) =>
      prev.some((tab) => tab.id === id)
        ? prev
        : [...prev, { id, kind, path: entry.path, title: entry.name }]
    );
    setActiveTabId(id);
  };

  const openCodePath = (filePath: string) => {
    const id = `code:${filePath}`;
    setOpenTabs((prev) =>
      prev.some((tab) => tab.id === id)
        ? prev
        : [
            ...prev,
            {
              id,
              kind: 'code',
              path: filePath,
              title: fileBaseName(filePath),
            },
          ]
    );
    setActiveTabId(id);
  };

  const openPreview = () => {
    setOpenTabs((prev) =>
      prev.some((tab) => tab.id === PREVIEW_TAB_ID)
        ? prev
        : [...prev, { id: PREVIEW_TAB_ID, kind: 'preview', title: t.previewTabTitle }]
    );
    setActiveTabId(PREVIEW_TAB_ID);
  };

  const closeTab = (id: string) => {
    const index = openTabs.findIndex((tab) => tab.id === id);
    const next = openTabs.filter((tab) => tab.id !== id);
    setOpenTabs(next);
    if (activeTabId === id) {
      const neighbor = next[Math.min(Math.max(index, 0), next.length - 1)];
      setActiveTabId(neighbor?.id ?? null);
    }
  };

  const startResizeTerminal = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = terminalHeight;
    const handleMove = (moveEvent: MouseEvent) => {
      const delta = startY - moveEvent.clientY;
      setTerminalHeight(Math.min(520, Math.max(120, startHeight + delta)));
    };
    const handleUp = () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  };

  const activeTab = openTabs.find((tab) => tab.id === activeTabId) ?? null;

  if (!workspace) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <FolderOpen className={`mb-3 h-10 w-10 ${isMuse ? 'text-cyan-400/80' : 'text-emerald-400/80'}`} />
        <div className="text-[16px] font-semibold text-slate-200">{t.workspaceEmptyTitle}</div>
        <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-slate-500">
          {t.workspaceEmptyDesc}
        </p>
        <button
          type="button"
          onClick={onSelectWorkspace}
          className={`mt-5 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-opacity hover:opacity-90 ${accentButton}`}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          {t.browseFolder}
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* Workspace Toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-slate-700/40 bg-[#080c14]/80 px-2 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setExplorerOpen((prev) => !prev)}
            title={t.toggleExplorer}
            aria-label={t.toggleExplorer}
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-slate-800/70 ${
              explorerOpen ? accentText : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onSelectWorkspace}
            title={`${workspace} — ${t.browseFolder}`}
            className={`flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-slate-800/60 ${accentBorder}`}
          >
            <FolderOpen className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
            <span className="truncate text-[12px] font-medium text-slate-200">
              {fileBaseName(workspace)}
            </span>
            <span className="hidden truncate font-mono text-[10.5px] text-slate-500 lg:inline">
              {shortenPath(workspace)}
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={openPreview}
            title={t.openPreview}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors hover:bg-slate-800/70 ${
              activeTab?.kind === 'preview' ? accentText : 'text-slate-300'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.openPreview}</span>
          </button>
          <button
            type="button"
            onClick={() => setTerminalOpen((prev) => !prev)}
            title={terminalOpen ? t.hideTerminal : t.showTerminal}
            aria-label={terminalOpen ? t.hideTerminal : t.showTerminal}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors hover:bg-slate-800/70 ${
              terminalOpen ? accentText : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <SquareTerminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.terminalTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => setTreeRefresh((prev) => prev + 1)}
            title={t.refreshExplorer}
            aria-label={t.refreshExplorer}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Explorer + Editor */}
      <div className="flex min-h-0 flex-1">
        {explorerOpen && (
          <FileExplorer
            workspace={workspace}
            refreshKey={treeRefresh}
            onOpenFile={openFile}
            t={t}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-slate-800/80 bg-[#080c14]/85">
            {openTabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={0}
                  onClick={() => setActiveTabId(tab.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setActiveTabId(tab.id);
                    }
                  }}
                  title={tab.path ?? tab.title}
                  className={`group flex shrink-0 cursor-pointer select-none items-center gap-1.5 border-r border-slate-800/70 px-2.5 text-[11.5px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-slate-400 ${
                    isActive
                      ? `bg-[#0b0f17] text-slate-100 ${
                          isMuse
                            ? 'shadow-[inset_0_2px_0_0_#22d3ee]'
                            : 'shadow-[inset_0_2px_0_0_#34d399]'
                        }`
                      : 'text-slate-400 hover:bg-slate-800/45 hover:text-slate-200'
                  }`}
                >
                  {tab.kind === 'preview' ? (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  ) : (
                    <FileGlyph name={tab.title} />
                  )}
                  <span className="max-w-[160px] truncate">{tab.title}</span>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      closeTab(tab.id);
                    }}
                    title={t.closeTab}
                    aria-label={`${t.closeTab} ${tab.title}`}
                    className="rounded p-0.5 text-slate-600 opacity-70 transition-colors hover:bg-slate-800 hover:text-slate-200 group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
            {openTabs.length === 0 && (
              <div className="flex items-center px-3 text-[11px] text-slate-600">
                {t.workspaceTabHint}
              </div>
            )}
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0b0f17]">
            {openTabs.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                <div
                  className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl ring-1 ring-inset ${
                    isMuse
                      ? 'bg-cyan-500/10 ring-cyan-400/25'
                      : 'bg-emerald-500/10 ring-emerald-400/25'
                  }`}
                >
                  <Code2 className={`h-5 w-5 ${accentText}`} />
                </div>
                <div className="text-[15px] font-semibold text-slate-200">
                  {t.workspaceWelcomeTitle}
                </div>
                <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-slate-500">
                  {t.workspaceWelcomeDesc}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={openPreview}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-1.5 text-[11.5px] font-medium text-slate-200 transition-colors ${accentBorder} hover:bg-slate-800/70`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {t.openPreview}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminalOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-1.5 text-[11.5px] font-medium text-slate-200 transition-colors ${accentBorder} hover:bg-slate-800/70`}
                  >
                    <SquareTerminal className="h-3.5 w-3.5" />
                    {t.showTerminal}
                  </button>
                </div>
              </div>
            ) : (
              openTabs.map((tab) => (
                <div
                  key={tab.id}
                  className={tab.id === activeTabId ? 'h-full min-h-0' : 'hidden'}
                >
                  {tab.kind === 'code' && tab.path && (
                    <CodeViewer
                      workspace={workspace}
                      filePath={tab.path}
                      fileName={tab.title}
                      t={t}
                    />
                  )}
                  {tab.kind === 'document' && tab.path && (
                    <DocumentPreview
                      workspace={workspace}
                      filePath={tab.path}
                      fileName={tab.title}
                      t={t}
                      showToast={showToast}
                      onOpenAsCode={openCodePath}
                    />
                  )}
                  {tab.kind === 'preview' && (
                    <LocalhostPreview t={t} showToast={showToast} />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Terminal Panel (kept mounted so running commands survive collapsing) */}
          <div className={terminalOpen ? 'shrink-0' : 'hidden'}>
            <div
              onMouseDown={startResizeTerminal}
              title={t.resizeTerminal}
              className="h-1 cursor-row-resize bg-slate-800/40 transition-colors hover:bg-slate-600/70"
            />
            <div style={{ height: terminalHeight }}>
              <TerminalPanel
                workspace={workspace}
                engine={engine}
                t={t}
                collapsed={!terminalOpen}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
