import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileCode2, FolderGit2, Image as ImageIcon, Paperclip, Sparkles, Terminal } from 'lucide-react';
import { Composer } from './components/Composer';
import { ExecutionLogAccordion } from './components/ExecutionLogAccordion';
import { InspectorPanel } from './components/InspectorPanel';
import { InteractiveRequestCard } from './components/InteractiveRequestCard';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { MuseLogo } from './components/MuseLogo';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { Titlebar, type MainView } from './components/Titlebar';
import { WorkspaceView } from './components/workspace/WorkspaceView';
import { TRANSLATIONS } from './i18n/translations';
import {
  agentBridge,
  DEFAULT_SETTINGS,
  formatUsd,
  getModeLabel,
  normalizeModeForEngine,
  type AgentEngine,
  type AgentMode,
  type AgentSession,
  type AgentSettings,
  type ChatMessage,
  type ExecutionStatus,
  type InteractiveRequest,
  type OpenCodeStatus,
  type RawLogEntry,
  type TokenUsage,
} from './services/agentBridge';
import { fileBaseName, formatShortTime, isImagePath } from './utils/formatters';

const STORAGE_SESSIONS_KEY = 'muse_studio_sessions_v3';
const STORAGE_SETTINGS_KEY = 'muse_studio_settings_v3';

function makeSession(workspace = '', engine: AgentEngine = 'muse', mode: AgentMode = 'wonder_full'): AgentSession {
  return {
    id: `session_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New session',
    workspace,
    updatedAt: new Date().toISOString(),
    engine,
    mode,
    messages: [],
    modifiedFiles: [],
  };
}

function loadSavedSessions(): AgentSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AgentSession[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read issues
  }
  return [];
}

function loadSavedSettings(): AgentSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AgentSettings>) };
    }
  } catch {
    // Ignore storage read issues
  }
  return DEFAULT_SETTINGS;
}

export default function App() {
  const [sessions, setSessions] = useState<AgentSession[]>(() => {
    const saved = loadSavedSessions();
    return saved.length > 0 ? saved : [makeSession()];
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(() => loadSavedSessions()[0]?.id ?? '');
  const [rawLogs, setRawLogs] = useState<RawLogEntry[]>([]);
  const [settings, setSettings] = useState<AgentSettings>(loadSavedSettings);
  const [activeEngine, setActiveEngine] = useState<AgentEngine>(() => settings.defaultEngine);
  const [modeByEngine, setModeByEngine] = useState<Record<AgentEngine, AgentMode>>({
    muse: settings.defaultMuseMode,
    opencode: settings.defaultOpenCodeMode,
  });
  const [usage, setUsage] = useState<TokenUsage | null>(null);
  const [openCodeStatus, setOpenCodeStatus] = useState<OpenCodeStatus>({
    model: null,
    provider: null,
    reportedCostUsd: null,
    sessionTokens: null,
  });
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [statusBySession, setStatusBySession] = useState<Record<string, ExecutionStatus>>({});
  const [mainView, setMainView] = useState<MainView>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [quotaNotice, setQuotaNotice] = useState<{
    sessionId: string;
    engine: AgentEngine;
    detail: string;
    retryAt: number | null;
    isQuotaError: boolean;
    errorType?: string | null;
  } | null>(null);
  const [interactiveBySession, setInteractiveBySession] = useState<Record<string, InteractiveRequest[]>>({});
  const [nowTick, setNowTick] = useState(() => Date.now());

  const timelineEndRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = TRANSLATIONS[settings.language];
  const activeMode = modeByEngine[activeEngine];

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null,
    [sessions, activeSessionId]
  );

  const activeStatus: ExecutionStatus = activeSession
    ? statusBySession[activeSession.id] ?? 'idle'
    : 'idle';

  const activeLogs = useMemo(
    () =>
      activeSession
        ? rawLogs.filter((l) => l.sessionId === activeSession.id)
        : rawLogs,
    [rawLogs, activeSession]
  );

  const starterPrompts = useMemo(
    () => [
      {
        icon: FolderGit2,
        title: t.starterGitTitle,
        prompt: t.starterGitPrompt,
      },
      {
        icon: FileCode2,
        title: t.starterHelperTitle,
        prompt: t.starterHelperPrompt,
      },
      {
        icon: Terminal,
        title: t.starterCacheTitle,
        prompt: t.starterCachePrompt,
      },
    ],
    [t]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore quota errors
    }
  }, [sessions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  // Initial status fetch via unified bridge
  useEffect(() => {
    agentBridge.getOpenCodeStatus().then(setOpenCodeStatus).catch(() => {});
  }, []);

  // Subscribe to agentBridge IPC events
  useEffect(() => {
    const unsubStream = agentBridge.onStreamEvent((event) => {
      switch (event.type) {
        case 'status_changed':
          setStatusBySession((prev) => ({
            ...prev,
            [event.sessionId]: event.status,
          }));
          break;

        case 'opencode_status_updated':
          setOpenCodeStatus(event.status);
          break;

        case 'cli_error': {
          const retryAt = typeof event.retryAt === 'number'
            ? event.retryAt
            : typeof event.retryAfterMs === 'number'
              ? Date.now() + event.retryAfterMs
              : null;
          setQuotaNotice({
            sessionId: event.sessionId,
            engine: event.engine,
            detail: event.detail,
            retryAt,
            isQuotaError: event.isQuotaError,
            errorType: event.errorType,
          });
          setNowTick(Date.now());
          const lang = TRANSLATIONS[settings.language];
          const firstLine = event.detail.split('\n').find((line) => line.trim())?.trim() ?? '';
          const shortDetail = firstLine.length > 90 ? `${firstLine.slice(0, 90)}…` : firstLine;
          showToast(`${event.isQuotaError ? lang.errorToastQuota : lang.errorToastGeneric}${shortDetail ? ` · ${shortDetail}` : ''}`);
          break;
        }

        case 'interactive_request': {
          const incoming: InteractiveRequest = {
            id: event.requestId,
            sessionId: event.sessionId,
            kind: event.kind,
            title: event.title,
            description: event.description,
            action: event.action,
            resources: event.resources,
            fields: event.fields,
          };
          setInteractiveBySession((prev) => {
            const existing = prev[event.sessionId] ?? [];
            const next = [...existing.filter((item) => item.id !== incoming.id), incoming];
            return { ...prev, [event.sessionId]: next };
          });
          setStatusBySession((prev) => ({ ...prev, [event.sessionId]: 'waiting_approval' }));
          break;
        }

        case 'interactive_resolved':
          setInteractiveBySession((prev) => ({
            ...prev,
            [event.sessionId]: (prev[event.sessionId] ?? []).filter((item) => item.id !== event.requestId),
          }));
          break;

        case 'session_linked':
          setSessions((prev) => prev.map((session) =>
            session.id === event.sessionId ? { ...session, cliSessionId: event.cliSessionId } : session
          ));
          break;

        case 'message_usage':
          setSessions((prev) => prev.map((session) => session.id !== event.sessionId ? session : {
            ...session,
            messages: session.messages.map((message) => message.id === event.messageId
              ? { ...message, tokensUsed: event.tokensUsed }
              : message),
          }));
          if (event.sessionId === activeSessionId) {
            setUsage({ used: event.tokensUsed });
          }
          break;

        case 'files_updated':
          setSessions((prev) => prev.map((session) => session.id === event.sessionId
            ? { ...session, modifiedFiles: event.files }
            : session));
          break;

        case 'message_start':
          setSessions((prev) =>
            prev.map((sess) => {
              if (sess.id !== event.sessionId) return sess;
              const newMsg: ChatMessage = {
                id: event.messageId,
                role: 'assistant',
                content: '',
                timestamp: event.timestamp,
                engine: event.engine,
                mode: event.mode,
                logs: [],
                isStreaming: true,
              };
              return {
                ...sess,
                engine: event.engine,
                mode: event.mode,
                updatedAt: event.timestamp,
                messages: [...sess.messages, newMsg],
              };
            })
          );
          break;

        case 'log_step':
          setSessions((prev) =>
            prev.map((sess) => {
              if (sess.id !== event.sessionId) return sess;
              return {
                ...sess,
                messages: sess.messages.map((m) =>
                  m.id === event.messageId
                    ? { ...m, logs: [...(m.logs ?? []), event.step] }
                    : m
                ),
              };
            })
          );
          break;

        case 'text_delta':
          setSessions((prev) =>
            prev.map((sess) => {
              if (sess.id !== event.sessionId) return sess;
              return {
                ...sess,
                messages: sess.messages.map((m) =>
                  m.id === event.messageId
                    ? { ...m, content: m.content + event.delta }
                    : m
                ),
              };
            })
          );
          break;

        case 'message_complete':
          setSessions((prev) =>
            prev.map((sess) => {
              if (sess.id !== event.sessionId) return sess;
              return {
                ...sess,
                updatedAt: new Date().toISOString(),
                messages: sess.messages.map((m) =>
                  m.id === event.messageId
                    ? {
                        ...m,
                        isStreaming: false,
                        tokensUsed: event.tokensUsed || m.tokensUsed,
                        costUsd: event.costUsd ?? m.costUsd,
                        content:
                          event.stopped && !m.content.trim()
                            ? `*${TRANSLATIONS[settings.language].stoppedByUser}*`
                            : m.content,
                      }
                    : m
                ),
              };
            })
          );
          break;
      }
    });

    const unsubRaw = agentBridge.onRawLog((entry) => {
      setRawLogs((prev) => [...prev.slice(-199), entry]);
    });

    return () => {
      unsubStream();
      unsubRaw();
    };
  }, [settings.language, showToast]);

  useEffect(() => {
    if (!quotaNotice?.retryAt) return;
    setNowTick(Date.now());
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [quotaNotice?.retryAt]);

  useEffect(() => {
    if (!activeSessionId && sessions[0]) setActiveSessionId(sessions[0].id);
  }, [activeSessionId, sessions]);

  useEffect(() => {
    timelineEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, activeSession?.id]);

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    const target = sessions.find((s) => s.id === id);
    if (target) {
      setActiveEngine(target.engine);
      setModeByEngine((prev) => ({
        ...prev,
        [target.engine]: normalizeModeForEngine(target.engine, target.mode),
      }));
      if (target.workspace) {
        void agentBridge.getWorkspaceChanges(target.workspace).then((files) => {
          setSessions((prev) => prev.map((session) => session.id === target.id ? { ...session, modifiedFiles: files } : session));
        }).catch((error) => showToast(error instanceof Error ? error.message : String(error)));
      }
    }
  };

  const handleEngineChange = (nextEngine: AgentEngine) => {
    if (nextEngine === activeEngine) return;
    setActiveEngine(nextEngine);
    if (nextEngine === 'opencode') {
      agentBridge.getOpenCodeStatus().then(setOpenCodeStatus).catch(() => {});
    }
    showToast(`${t.toastEngineSwitched} ${nextEngine === 'opencode' ? 'OpenCode' : 'Meta Muse'}`);
  };

  const handleModeChange = (mode: AgentMode) => {
    const normalized = normalizeModeForEngine(activeEngine, mode);
    setModeByEngine((prev) => ({ ...prev, [activeEngine]: normalized }));
    if (activeEngine === 'opencode') {
      agentBridge.getOpenCodeStatus().then(setOpenCodeStatus).catch(() => {});
    }
  };

  const handleSelectWorkspace = async () => {
    try {
      const selected = await agentBridge.selectWorkspace();
      if (!selected) return;
      if (!activeSession) {
        const next = makeSession(selected, activeEngine, activeMode);
        setSessions((prev) => [next, ...prev]);
        setActiveSessionId(next.id);
      } else {
        setSessions((prev) => prev.map((s) => s.id === activeSession.id ? { ...s, workspace: selected } : s));
      }
      const files = await agentBridge.getWorkspaceChanges(selected);
      setSessions((prev) => prev.map((session) => session.workspace === selected ? { ...session, modifiedFiles: files } : session));
      showToast(`${t.toastWorkspaceSet} ${selected}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  const handleOpenWorkspace = async () => {
    if (!activeSession?.workspace) return handleSelectWorkspace();
    try { await agentBridge.openWorkspace(activeSession.workspace); }
    catch (error) { showToast(error instanceof Error ? error.message : String(error)); }
  };

  const handleRefreshStatus = async () => {
    setIsRefreshingStatus(true);
    try {
      if (activeEngine === 'muse') {
        if (!activeSession?.workspace) {
          showToast('Choose a project folder first.');
          return;
        }
        const text = await agentBridge.getMuseUsage(settings.museCliPath, activeSession.workspace);
        setRawLogs((prev) => [...prev.slice(-199), {
          id: `log_${Date.now()}`, sessionId: activeSession.id, engine: 'muse', timestamp: new Date().toLocaleTimeString(), level: 'stdout', payload: text || 'Muse CLI returned no usage output.',
        }]);
        showToast('Loaded usage from Muse CLI');
      } else {
        const updated = await agentBridge.getOpenCodeStatus();
        setOpenCodeStatus(updated);
        showToast(updated.reportedCostUsd === null ? 'OpenCode has not reported cost yet.' : `CLI-reported cost: ${formatUsd(updated.reportedCostUsd)}`);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    } finally {
      setIsRefreshingStatus(false);
    }
  };

  const handleNewSession = () => {
    const newSession = makeSession(activeSession?.workspace ?? '', activeEngine, activeMode);
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (id === activeSessionId) {
        if (next.length > 0) {
          setActiveSessionId(next[0].id);
          setActiveEngine(next[0].engine);
        } else {
          const fallback = makeSession('', activeEngine, activeMode);
          setActiveSessionId(fallback.id);
          return [fallback];
        }
      }
      return next;
    });
  };

  const handleSendPrompt = async (prompt: string, attachments: string[] = []) => {
    if (!activeSession) return;
    setQuotaNotice(null);
    setInteractiveBySession((prev) => ({ ...prev, [activeSession.id]: [] }));
    if (!activeSession.workspace) {
      showToast('Choose a project folder first.');
      return;
    }
    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: `msg_u_${Date.now().toString(36)}`,
      role: 'user',
      content: prompt,
      timestamp: now,
      engine: activeEngine,
      mode: activeMode,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const isFresh = activeSession.messages.length === 0;
    const derivedTitle = isFresh
      ? prompt.slice(0, 42) + (prompt.length > 42 ? '…' : '')
      : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title: derivedTitle,
              engine: activeEngine,
              mode: activeMode,
              updatedAt: now,
              messages: [...s.messages, userMessage],
            }
          : s
      )
    );

    try {
      await agentBridge.sendPrompt(activeSession, prompt, activeEngine, activeMode, settings, attachments);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setSessions((prev) => prev.map((s) => s.id === activeSession.id ? {
        ...s,
        messages: [...s.messages, {
          id: `msg_error_${Date.now()}`,
          role: 'assistant',
          content: `**Could not start CLI**\n\n${detail}`,
          timestamp: new Date().toISOString(),
          engine: activeEngine,
          mode: activeMode,
        }],
      } : s));
      showToast(detail);
    }
  };

  const handleStopExecution = async () => {
    if (!activeSession) return;
    const sessionId = activeSession.id;
    setInteractiveBySession((prev) => ({ ...prev, [sessionId]: [] }));
    // Release the composer immediately so a missed `session.idle` event can never
    // leave the stop button stuck or block further prompts.
    setStatusBySession((prev) => ({ ...prev, [sessionId]: 'idle' }));
    setSessions((prev) => prev.map((s) => s.id === sessionId ? {
      ...s,
      messages: s.messages.map((m) => m.isStreaming ? { ...m, isStreaming: false } : m),
    } : s));
    try {
      await agentBridge.stopExecution(sessionId);
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
      setStatusBySession((prev) => ({ ...prev, [sessionId]: 'idle' }));
    }
  };

  const handleInteractiveResponse = async (
    request: InteractiveRequest,
    response: { decision?: 'once' | 'always' | 'reject'; answer?: Record<string, string | number | boolean | string[]> },
  ) => {
    if (!activeSession) return;
    const cliSessionId = activeSession.cliSessionId;
    if (!cliSessionId) {
      showToast('OpenCode session is not linked yet. Try sending the prompt again.');
      return;
    }
    try {
      await agentBridge.respondInteractive({
        workspace: activeSession.workspace,
        cliSessionId,
        requestId: request.id,
        kind: request.kind,
        decision: response.decision,
        answer: response.answer,
      });
      setInteractiveBySession((prev) => ({
        ...prev,
        [activeSession.id]: (prev[activeSession.id] ?? []).filter((item) => item.id !== request.id),
      }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  const handleRetryLastPrompt = () => {
    if (!activeSession || activeStatus !== 'idle') return;
    const lastUserMessage = [...activeSession.messages].reverse().find((message) => message.role === 'user');
    if (lastUserMessage) {
      void handleSendPrompt(lastUserMessage.content, lastUserMessage.attachments ?? []);
    }
  };

  const handleQuickAction = (action: 'usage' | 'git_status' | 'clear_cache') => {
    if (action === 'usage') {
      void handleRefreshStatus();
    } else if (action === 'git_status') {
      if (!activeSession?.workspace) { showToast('Choose a project folder first.'); return; }
      void agentBridge.gitStatus(activeSession.workspace).then((status) => {
        const content = status || 'Git working tree is clean.';
        setSessions((prev) => prev.map((s) => s.id === activeSession.id ? {
          ...s,
          messages: [...s.messages, {
            id: `msg_git_${Date.now()}`,
            role: 'assistant',
            content: `**Git status**\n\n\`\`\`text\n${content}\n\`\`\``,
            timestamp: new Date().toISOString(),
            engine: activeEngine,
            mode: activeMode,
          }],
        } : s));
        return agentBridge.getWorkspaceChanges(activeSession.workspace).then((files) => {
          setSessions((prev) => prev.map((s) => s.id === activeSession.id ? { ...s, modifiedFiles: files } : s));
        });
      }).catch((error) => showToast(error instanceof Error ? error.message : String(error)));
    } else {
      void handleSendPrompt('Clear cache directories (.vite, node_modules/.cache, dist)');
    }
  };

  const handleUpdateSettings = (patch: Partial<AgentSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleOpenCodeAuthLogin = async () => {
    try {
      await agentBridge.openCodeAuthLogin(settings.openCodeCliPath);
      showToast(settings.language === 'vi' ? 'Đã mở cửa sổ đăng nhập OpenCode' : 'Opened OpenCode sign-in window');
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error));
    }
  };

  const backdropClass =
    settings.glowIntensity === 'vivid' ? 'engine-backdrop-vivid' : 'engine-backdrop-subtle';
  const isMuse = activeEngine === 'muse';
  const activeInteractive = activeSession
    ? interactiveBySession[activeSession.id] ?? []
    : [];
  const remainingRetryMs = quotaNotice?.retryAt
    ? Math.max(0, quotaNotice.retryAt - nowTick)
    : 0;
  const retryCountdown = remainingRetryMs >= 3_600_000
    ? `${Math.floor(remainingRetryMs / 3_600_000)}h ${Math.floor((remainingRetryMs % 3_600_000) / 60_000)}m`
    : `${Math.max(1, Math.ceil(remainingRetryMs / 60_000))}m`;

  return (
    <div
      data-engine={activeEngine}
      className={`${backdropClass} flex h-screen w-screen flex-col overflow-hidden text-slate-100`}
    >
      <Titlebar
        workspace={activeSession?.workspace ?? ''}
        onSelectWorkspace={handleSelectWorkspace}
        onOpenWorkspace={handleOpenWorkspace}
        activeView={mainView}
        onViewChange={setMainView}
        engine={activeEngine}
        onEngineChange={handleEngineChange}
        openCodeModel={settings.openCodeConfiguredModel}
        onOpenCodeModelChange={(model) => handleUpdateSettings({ openCodeConfiguredModel: model })}
        openCodeCliPath={settings.openCodeCliPath}
        mode={activeMode}
        onModeChange={handleModeChange}
        usage={usage}
        openCodeStatus={openCodeStatus}
        isRefreshingStatus={isRefreshingStatus}
        onRefreshStatus={handleRefreshStatus}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((p) => !p)}
        onOpenSettings={() => setSettingsOpen(true)}
        t={t}
      />

      {/* Main 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className={mainView === 'chat' ? 'flex h-full min-h-0 shrink-0' : 'hidden'}>
          <Sidebar
            open={sidebarOpen}
            engine={activeEngine}
            sessions={sessions}
            activeSessionId={activeSession?.id ?? ''}
            onSelectSession={handleSelectSession}
            onNewSession={handleNewSession}
            onDeleteSession={handleDeleteSession}
            onQuickAction={handleQuickAction}
            isBusy={activeStatus !== 'idle'}
            t={t}
          />
        </div>

        {/* Center Main Area: Chat and Workspace stay mounted (hidden when inactive) */}
        <div className="relative flex min-w-0 flex-1 flex-col">
        <main className={mainView === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          {quotaNotice?.sessionId === activeSession?.id && (
            <div role="alert" className="mx-4 mt-3 flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/55 px-4 py-3 text-[12px] text-rose-100 shadow-lg sm:mx-6">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">
                  {quotaNotice.engine === 'opencode' ? 'OpenCode' : 'Muse'} ·{' '}
                  {quotaNotice.isQuotaError ? t.errorQuotaTitle : t.errorGenericTitle}
                  {quotaNotice.errorType && !quotaNotice.isQuotaError ? ` (${quotaNotice.errorType})` : ''}
                </div>
                <div className="mt-1 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-rose-200/90">
                  {quotaNotice.detail}
                </div>
                {quotaNotice.retryAt && (
                  <div className="mt-2 font-medium text-amber-200">
                    {remainingRetryMs > 0 ? (
                      <>
                        {t.errorRecoversAt}{' '}
                        {new Date(quotaNotice.retryAt).toLocaleString(
                          settings.language === 'vi' ? 'vi-VN' : 'en-US',
                          { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }
                        )}{' '}
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px]">
                          -{retryCountdown}
                        </span>
                      </>
                    ) : (
                      t.errorReadyToRetry
                    )}
                  </div>
                )}
                {quotaNotice.isQuotaError && (
                  <div className="mt-1.5 text-[11px] text-rose-200/70">{t.errorHintQuota}</div>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={activeStatus !== 'idle'}
                    onClick={handleRetryLastPrompt}
                    className="rounded border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[11.5px] font-medium text-rose-100 hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.retry}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuotaNotice(null)}
                className="shrink-0 rounded px-2 py-1 text-rose-200 hover:bg-rose-900/70"
              >
                {t.errorClose}
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-4xl">
              {!activeSession || activeSession.messages.length === 0 ? (
                <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
                  <MuseLogo className="mb-4 h-11 w-11" />
                  <h1 className="text-[22px] font-semibold tracking-tight text-slate-100">
                    {t.emptyTitle}
                  </h1>
                  <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-slate-400">
                    {isMuse ? t.emptySubtitleMuse : t.emptySubtitleOpenCode}{' '}
                    <span
                      className={`font-mono text-[12px] ${
                        isMuse ? 'text-cyan-300' : 'text-emerald-300'
                      }`}
                    >
                      {activeSession?.workspace || 'Choose a project folder'}
                    </span>
                    .
                  </p>

                  <div className="mt-7 grid w-full max-w-2xl gap-2.5 sm:grid-cols-3">
                    {starterPrompts.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => handleSendPrompt(item.prompt)}
                          className={`glass-surface group rounded-xl border border-slate-700/50 p-3.5 text-left transition-colors hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                            isMuse ? 'hover:border-cyan-400/45' : 'hover:border-emerald-400/45'
                          }`}
                        >
                          <Icon
                            className={`mb-2 h-4 w-4 ${
                              isMuse ? 'text-cyan-400/90' : 'text-emerald-400/90'
                            }`}
                          />
                          <div className="text-[12.5px] font-medium text-slate-200 group-hover:text-white">
                            {item.title}
                          </div>
                          <div className="mt-1 line-clamp-2 text-[11.5px] text-slate-500">
                            {item.prompt}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 pb-4">
                  {activeSession.messages.map((message) => {
                    if (message.role === 'user') {
                      return (
                        <div key={message.id} className="flex justify-end">
                          <div className="max-w-[82%] rounded-2xl rounded-tr-sm border border-slate-700/60 bg-slate-800/75 px-4 py-3 text-[13.5px] leading-relaxed text-slate-100 shadow-sm backdrop-blur-sm">
                            {message.attachments && message.attachments.length > 0 && (
                              <div className="mb-2 flex flex-wrap gap-1.5">
                                {message.attachments.map((file) => (
                                  <span
                                    key={file}
                                    title={file}
                                    className="inline-flex items-center gap-1 rounded bg-slate-900/75 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
                                  >
                                    {isImagePath(file) ? (
                                      <ImageIcon className="h-3 w-3 shrink-0" />
                                    ) : (
                                      <Paperclip className="h-3 w-3 shrink-0" />
                                    )}
                                    {fileBaseName(file)}
                                  </span>
                                ))}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap">{message.content}</p>
                            <div className="mt-1.5 flex items-center justify-end gap-2 font-mono text-[10.5px] text-slate-400 tabular-nums">
                              <span>{message.engine === 'opencode' ? 'OC' : 'M'}</span>
                              <span>·</span>
                              <span>{formatShortTime(message.timestamp)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const msgIsOpenCode = message.engine === 'opencode';

                    return (
                      <article
                        key={message.id}
                        className={`glass-surface rounded-xl border p-4 sm:p-5 ${
                          msgIsOpenCode ? 'border-emerald-500/20' : 'border-slate-700/45'
                        }`}
                      >
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <div
                              className={`flex h-6 w-6 items-center justify-center rounded-md ring-1 ring-inset ${
                                msgIsOpenCode
                                  ? 'bg-emerald-500/15 ring-emerald-400/30'
                                  : 'bg-gradient-to-br from-cyan-500/20 to-violet-500/25 ring-cyan-400/25'
                              }`}
                            >
                              {msgIsOpenCode ? (
                                <Terminal className="h-3.5 w-3.5 text-emerald-300" />
                              ) : (
                                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                              )}
                            </div>
                            <span className="text-[12.5px] font-semibold text-slate-100">
                              {msgIsOpenCode ? 'OpenCode Agent' : 'Muse Agent'}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              · {getModeLabel(message.engine ?? 'muse', message.mode)}
                            </span>
                          </div>
                          <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                            {formatShortTime(message.timestamp)}
                            {message.tokensUsed
                              ? ` · ${message.tokensUsed.toLocaleString()} tok`
                              : ''}
                            {typeof message.costUsd === 'number'
                              ? ` · ${formatUsd(message.costUsd)}`
                              : ''}
                          </span>
                        </div>

                        {message.logs && message.logs.length > 0 && (
                          <ExecutionLogAccordion steps={message.logs} t={t} />
                        )}

                        {(message.content || message.isStreaming) && (
                          <MarkdownRenderer
                            content={message.content}
                            isStreaming={message.isStreaming}
                          />
                        )}

                      </article>
                    );
                  })}
                  <div ref={timelineEndRef} />
                </div>
              )}
            </div>
          </div>

          {activeInteractive.map((request) => (
            <InteractiveRequestCard
              key={request.id}
              request={request}
              onSubmit={(response) => void handleInteractiveResponse(request, response)}
              onCancel={() => void handleStopExecution()}
              t={t}
            />
          ))}

          <Composer
            engine={activeEngine}
            status={activeStatus}
            onSend={handleSendPrompt}
            onStop={handleStopExecution}
            workspace={activeSession?.workspace ?? ''}
            onPickAttachments={async () => {
              try { return await agentBridge.selectFiles(); }
              catch (error) { showToast(error instanceof Error ? error.message : String(error)); return []; }
            }}
            onSaveImage={(data) => agentBridge.saveClipboardImage(data)}
            onAttachmentError={showToast}
            t={t}
          />
        </main>

        <div className={mainView === 'workspace' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          <WorkspaceView
            workspace={activeSession?.workspace ?? ''}
            engine={activeEngine}
            t={t}
            onSelectWorkspace={handleSelectWorkspace}
            showToast={showToast}
          />
        </div>
        </div>

        <div className={mainView === 'chat' ? 'flex h-full min-h-0 shrink-0' : 'hidden'}>
          <InspectorPanel
            open={inspectorOpen}
            engine={activeEngine}
            rawLogs={activeLogs}
            modifiedFiles={activeSession?.modifiedFiles ?? []}
            autoScroll={settings.autoScrollLogs}
            onToggleAutoScroll={() =>
              handleUpdateSettings({ autoScrollLogs: !settings.autoScrollLogs })
            }
            onClearLogs={() =>
              setRawLogs((prev) =>
                activeSession ? prev.filter((l) => l.sessionId !== activeSession.id) : []
              )
            }
            t={t}
          />
        </div>
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        engine={activeEngine}
        onUpdate={handleUpdateSettings}
        onOpenCodeAuthLogin={handleOpenCodeAuthLogin}
        onClose={() => setSettingsOpen(false)}
        t={t}
      />

      {toast && (
        <div
          role="status"
          className={`glass-panel pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-3.5 py-2 text-[12px] font-medium text-slate-100 shadow-lg ${
            isMuse ? 'border-cyan-400/35' : 'border-emerald-400/35'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
