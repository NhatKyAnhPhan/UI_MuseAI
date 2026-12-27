import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Plus, Square, Terminal as TerminalIcon, Trash2, X } from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { agentBridge } from '../../services/agentBridge';
import type { AgentEngine } from '../../services/agentBridge';
import { shortenPath } from '../../utils/formatters';

type ChunkStream = 'stdout' | 'stderr' | 'command' | 'system';

interface TerminalChunk {
  id: number;
  stream: ChunkStream;
  text: string;
}

interface TerminalTab {
  id: string;
  cwd: string;
  running: boolean;
  output: TerminalChunk[];
  input: string;
  history: string[];
  historyIndex: number;
}

let terminalCounter = 0;
let chunkCounter = 0;

function createTerminalTab(workspace: string): TerminalTab {
  terminalCounter += 1;
  return {
    id: `term_${Date.now().toString(36)}_${terminalCounter}`,
    cwd: workspace,
    running: false,
    output: [],
    input: '',
    history: [],
    historyIndex: -1,
  };
}

function stripAnsi(text: string): string {
  return text
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\u001b[()][0-9A-Za-z]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function appendChunk(tab: TerminalTab, stream: ChunkStream, text: string): TerminalTab {
  if (!text) return tab;
  const last = tab.output[tab.output.length - 1];
  let output: TerminalChunk[];
  if (last && last.stream === stream && (stream === 'stdout' || stream === 'stderr')) {
    const combined = (last.text + text).slice(-120_000);
    output = [...tab.output.slice(0, -1), { ...last, text: combined }];
  } else {
    chunkCounter += 1;
    output = [...tab.output, { id: chunkCounter, stream, text }];
  }
  if (output.length > 2500) output = output.slice(-2000);
  return { ...tab, output };
}

interface TerminalPanelProps {
  workspace: string;
  engine: AgentEngine;
  t: Translations;
  collapsed: boolean;
}

const MAX_TERMINAL_TABS = 8;

export function TerminalPanel({ workspace, engine, t, collapsed }: TerminalPanelProps) {
  const [tabs, setTabs] = useState<TerminalTab[]>(() => [createTerminalTab(workspace)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id ?? '');
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const previousWorkspaceRef = useRef(workspace);
  const inputRef = useRef<HTMLInputElement>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);

  const isMuse = engine === 'muse';
  const accentText = isMuse ? 'text-cyan-300' : 'text-emerald-300';
  const accentBorder = isMuse ? 'border-cyan-400/70' : 'border-emerald-400/70';

  useEffect(() => {
    const unsubOutput = agentBridge.onTerminalOutput((event) => {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === event.terminalId
            ? appendChunk(tab, event.stream, stripAnsi(event.data))
            : tab
        )
      );
    });
    const unsubDone = agentBridge.onTerminalDone((event) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== event.terminalId) return tab;
          let next: TerminalTab = { ...tab, running: false, cwd: event.cwd || tab.cwd };
          if (!tab.running) return next;
          const last = next.output[next.output.length - 1];
          if (last && !last.text.endsWith('\n')) {
            next = appendChunk(next, 'system', '\n');
          }
          if (event.exitCode !== 0) {
            next = appendChunk(next, 'system', `[exit code ${event.exitCode}]\n`);
          }
          return next;
        })
      );
    });
    return () => {
      unsubOutput();
      unsubDone();
    };
  }, []);

  useEffect(() => {
    if (previousWorkspaceRef.current === workspace) return;
    previousWorkspaceRef.current = workspace;
    const oldIds = tabsRef.current.map((tab) => tab.id);
    oldIds.forEach((id) => {
      void agentBridge.terminalKill(id).catch(() => {});
    });
    const fresh = createTerminalTab(workspace);
    setTabs([fresh]);
    setActiveTabId(fresh.id);
  }, [workspace]);

  useEffect(
    () => () => {
      tabsRef.current.forEach((tab) => {
        void agentBridge.terminalKill(tab.id).catch(() => {});
      });
    },
    []
  );

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const totalOutputLength = activeTab
    ? activeTab.output.reduce((sum, chunk) => sum + chunk.text.length, 0)
    : 0;

  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ block: 'end' });
  }, [activeTab?.id, totalOutputLength, collapsed]);

  useEffect(() => {
    if (!collapsed && activeTab && !activeTab.running) {
      inputRef.current?.focus();
    }
  }, [activeTab?.id, activeTab?.running, collapsed]);

  const updateTab = (id: string, updater: (tab: TerminalTab) => TerminalTab) => {
    setTabs((prev) => prev.map((tab) => (tab.id === id ? updater(tab) : tab)));
  };

  const handleSubmit = async () => {
    if (!activeTab || activeTab.running) return;
    const command = activeTab.input.trim();
    if (!command) return;

    if (command === 'clear' || command === 'cls') {
      updateTab(activeTab.id, (tab) => ({ ...tab, input: '', output: [] }));
      return;
    }

    const history = [command, ...activeTab.history.filter((item) => item !== command)].slice(0, 100);
    const prompt = `PS ${shortenPath(activeTab.cwd)}> ${command}\n`;
    const started = appendChunk(
      {
        ...activeTab,
        input: '',
        running: true,
        history,
        historyIndex: -1,
      },
      'command',
      prompt
    );
    updateTab(activeTab.id, () => started);

    try {
      await agentBridge.terminalRun(activeTab.id, workspace, activeTab.cwd, command);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      updateTab(activeTab.id, (tab) =>
        appendChunk({ ...tab, running: false }, 'stderr', `${message}\n`)
      );
    }
  };

  const stopTab = async (id: string) => {
    updateTab(id, (tab) =>
      tab.running
        ? appendChunk({ ...tab, running: false }, 'system', `\n^C ${t.terminalStopped}\n`)
        : tab
    );
    try {
      await agentBridge.terminalKill(id);
    } catch {
      // Ignore kill failures
    }
  };

  const clearTab = (id: string) => {
    updateTab(id, (tab) => ({ ...tab, output: [] }));
  };

  const addTab = () => {
    if (tabsRef.current.length >= MAX_TERMINAL_TABS) return;
    const fresh = createTerminalTab(workspace);
    setTabs((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
  };

  const closeTab = (id: string) => {
    void agentBridge.terminalKill(id).catch(() => {});
    const current = tabsRef.current;
    const index = current.findIndex((tab) => tab.id === id);
    const remaining = current.filter((tab) => tab.id !== id);
    if (remaining.length === 0) {
      const fresh = createTerminalTab(workspace);
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    setTabs(remaining);
    if (activeTabId === id) {
      const next = remaining[Math.min(Math.max(index, 0), remaining.length - 1)];
      setActiveTabId(next.id);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!activeTab) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      void handleSubmit();
      return;
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'c') {
      if (activeTab.running) {
        event.preventDefault();
        void stopTab(activeTab.id);
      } else if (activeTab.input) {
        event.preventDefault();
        updateTab(activeTab.id, (tab) => ({ ...tab, input: '' }));
      }
      return;
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      clearTab(activeTab.id);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (activeTab.history.length === 0) return;
      const nextIndex = activeTab.historyIndex < 0 ? 0 : Math.min(activeTab.history.length - 1, activeTab.historyIndex + 1);
      updateTab(activeTab.id, (tab) => ({
        ...tab,
        historyIndex: nextIndex,
        input: tab.history[nextIndex] ?? '',
      }));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (activeTab.historyIndex < 0) return;
      const nextIndex = activeTab.historyIndex - 1;
      updateTab(activeTab.id, (tab) => ({
        ...tab,
        historyIndex: nextIndex,
        input: nextIndex >= 0 ? tab.history[nextIndex] ?? '' : '',
      }));
    }
  };

  const chunkClass = (stream: ChunkStream) => {
    switch (stream) {
      case 'stderr':
        return 'text-rose-300';
      case 'command':
        return accentText;
      case 'system':
        return 'text-slate-500';
      default:
        return 'text-slate-200';
    }
  };

  if (!activeTab) return null;

  return (
    <section
      className={`${
        collapsed ? 'hidden' : 'flex'
      } h-full min-h-0 flex-col border-t border-slate-700/40 bg-[#06090f]/95`}
    >
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-slate-800/70 bg-[#080c14]/90 px-2">
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
          {tabs.map((tab, index) => {
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                className={`group flex shrink-0 items-center gap-1 border-b-2 px-2 py-1 text-[11px] transition-colors ${
                  isActive
                    ? `${accentBorder} text-slate-100`
                    : 'border-transparent text-slate-500 hover:text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className="flex items-center gap-1.5"
                >
                  {tab.running ? (
                    <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${isMuse ? 'bg-cyan-400' : 'bg-emerald-400'}`} />
                  ) : (
                    <TerminalIcon className="h-3 w-3" />
                  )}
                  <span className="max-w-[120px] truncate">
                    {t.terminalTitle} {index + 1}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(tab.id)}
                  title={t.terminalClose}
                  aria-label={t.terminalClose}
                  className="rounded p-0.5 text-slate-600 opacity-70 transition-colors hover:bg-slate-800 hover:text-slate-200 group-hover:opacity-100"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={addTab}
            title={t.terminalNew}
            aria-label={t.terminalNew}
            className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => clearTab(activeTab.id)}
            title={t.terminalClear}
            aria-label={t.terminalClear}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className="min-h-0 flex-1 cursor-text overflow-y-auto whitespace-pre-wrap break-words px-3 py-2 font-mono text-[12px] leading-[1.55]"
        onClick={() => inputRef.current?.focus()}
      >
        {activeTab.output.length === 0 ? (
          <div className="text-slate-600">{t.terminalWelcome}</div>
        ) : (
          activeTab.output.map((chunk) => (
            <span key={chunk.id} className={chunkClass(chunk.stream)}>
              {chunk.text}
            </span>
          ))
        )}
        <div ref={outputEndRef} />
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-slate-800/60 px-3 py-2 font-mono text-[12px]">
        <span className={`shrink-0 select-none ${accentText}`}>
          PS {shortenPath(activeTab.cwd)}&gt;
        </span>
        <input
          ref={inputRef}
          value={activeTab.input}
          onChange={(event) => updateTab(activeTab.id, (tab) => ({ ...tab, input: event.target.value }))}
          onKeyDown={handleKeyDown}
          disabled={activeTab.running}
          placeholder={activeTab.running ? t.terminalRunning : t.terminalPlaceholder}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none disabled:opacity-60"
        />
        {activeTab.running && (
          <button
            type="button"
            onClick={() => void stopTab(activeTab.id)}
            title={t.terminalStop}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-medium text-rose-200 transition-colors hover:bg-rose-500/25"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            <span>{t.terminalStop}</span>
          </button>
        )}
      </div>
    </section>
  );
}
