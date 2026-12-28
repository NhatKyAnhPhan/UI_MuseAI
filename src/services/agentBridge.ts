import { isTauri, invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';

export type AgentEngine = 'muse' | 'opencode';
export type MuseMode = 'fast' | 'wonder_full';
export type OpenCodeMode = 'default' | 'custom_local';
export type AgentMode = MuseMode | OpenCodeMode;
export type AppLanguage = 'en' | 'vi';
export type ExecutionStatus = 'idle' | 'running' | 'waiting_approval';

export interface InteractiveFieldOption {
  value: string;
  label: string;
  description?: string;
}

export interface InteractiveField {
  key: string;
  type: string;
  title?: string;
  description?: string;
  required?: boolean;
  options?: InteractiveFieldOption[];
  default?: unknown;
}

export interface InteractiveRequest {
  id: string;
  sessionId: string;
  kind: 'permission' | 'form';
  title: string;
  description?: string | null;
  action?: string | null;
  resources?: string[];
  fields?: InteractiveField[];
}
export type FileChangeStatus = 'M' | 'A' | 'D';

export interface TokenUsage {
  used: number;
}

export interface OpenCodeStatus {
  model: string | null;
  provider: string | null;
  reportedCostUsd: number | null;
  sessionTokens: number | null;
}

export interface ExecutionLogStep {
  id: string;
  timestamp: string;
  kind: 'thinking' | 'tool_call' | 'shell' | 'file_edit';
  tool: string;
  summary: string;
  args: Record<string, unknown>;
  output?: string;
  durationMs?: number;
  status: 'running' | 'success' | 'denied' | 'error';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  engine?: AgentEngine;
  mode?: AgentMode;
  attachments?: string[];
  logs?: ExecutionLogStep[];
  isStreaming?: boolean;
  tokensUsed?: number;
  costUsd?: number;
}

export interface ModifiedFile {
  path: string;
  status: FileChangeStatus;
  additions: number;
  deletions: number;
  timestamp: string;
  diff: string;
}

export interface AgentSession {
  id: string;
  title: string;
  workspace: string;
  updatedAt: string;
  engine: AgentEngine;
  mode: AgentMode;
  messages: ChatMessage[];
  modifiedFiles: ModifiedFile[];
  cliSessionId?: string;
}

export interface DirectoryEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
}

export interface TerminalOutputEvent {
  terminalId: string;
  stream: 'stdout' | 'stderr';
  data: string;
}

export interface TerminalDoneEvent {
  terminalId: string;
  exitCode: number;
  cwd: string;
}

export interface RawLogEntry {
  id: string;
  sessionId: string;
  engine: AgentEngine;
  timestamp: string;
  level: 'info' | 'tool' | 'warn' | 'error' | 'stdout' | 'stderr';
  payload: string;
}

export interface AgentSettings {
  language: AppLanguage;
  autoScrollLogs: boolean;
  glowIntensity: 'subtle' | 'vivid';
  defaultEngine: AgentEngine;
  defaultMuseMode: MuseMode;
  defaultOpenCodeMode: OpenCodeMode;
  museCliPath: string;
  openCodeCliPath: string;
  openCodeEndpoint: string;
  openCodeModel: string;
  openCodeConfiguredModel: string;
}

export type StreamEvent =
  | { type: 'message_start'; sessionId: string; messageId: string; engine: AgentEngine; mode: AgentMode; timestamp: string }
  | { type: 'session_linked'; sessionId: string; cliSessionId: string }
  | { type: 'text_delta'; sessionId: string; messageId: string; delta: string }
  | { type: 'message_usage'; sessionId: string; messageId: string; tokensUsed: number }
  | { type: 'log_step'; sessionId: string; messageId: string; step: ExecutionLogStep }
  | { type: 'files_updated'; sessionId: string; files: ModifiedFile[] }
  | { type: 'opencode_status_updated'; status: OpenCodeStatus }
  | { type: 'cli_error'; sessionId: string; engine: AgentEngine; detail: string; retryAfterMs?: number | null; retryAt?: number | null; isQuotaError: boolean; errorType?: string | null }
  | { type: 'interactive_request'; sessionId: string; requestId: string; kind: 'permission' | 'form'; title: string; description?: string | null; action?: string | null; resources?: string[]; fields?: InteractiveField[] }
  | { type: 'interactive_resolved'; sessionId: string; requestId: string }
  | { type: 'message_complete'; sessionId: string; messageId: string; tokensUsed: number; costUsd?: number; stopped?: boolean }
  | { type: 'status_changed'; sessionId: string; status: ExecutionStatus };

export const DEFAULT_SETTINGS: AgentSettings = {
  language: 'en',
  autoScrollLogs: true,
  glowIntensity: 'vivid',
  defaultEngine: 'muse',
  defaultMuseMode: 'wonder_full',
  defaultOpenCodeMode: 'default',
  museCliPath: 'muse',
  openCodeCliPath: 'opencode',
  openCodeEndpoint: '',
  openCodeModel: '',
  openCodeConfiguredModel: '',
};

export const MODE_OPTIONS: Record<AgentEngine, Array<{ id: AgentMode; label: string; shortLabel: string }>> = {
  muse: [
    { id: 'fast', label: 'Fast · low reasoning', shortLabel: 'Fast' },
    { id: 'wonder_full', label: 'Wonder Full · high reasoning', shortLabel: 'Wonder Full' },
  ],
  opencode: [
    { id: 'default', label: 'OpenCode configured model', shortLabel: 'Default' },
    { id: 'custom_local', label: 'Custom API / Local', shortLabel: 'Local' },
  ],
};

export function normalizeModeForEngine(engine: AgentEngine, mode?: string): AgentMode {
  if (engine === 'muse') return mode === 'fast' ? 'fast' : 'wonder_full';
  return mode === 'custom_local' ? 'custom_local' : 'default';
}

export function getModeLabel(engine: AgentEngine, mode?: AgentMode): string {
  const normalized = normalizeModeForEngine(engine, mode);
  return MODE_OPTIONS[engine].find((item) => item.id === normalized)?.label ?? normalized;
}

export function isDesktopRuntime(): boolean {
  return isTauri();
}

export function formatTokenCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(4)}`;
}

function registerListener<T>(event: string, callback: (payload: T) => void): () => void {
  let active = true;
  let unlisten: UnlistenFn | undefined;
  void listen<T>(event, (message) => callback(message.payload)).then((stop) => {
    if (active) unlisten = stop;
    else stop();
  });
  return () => {
    active = false;
    unlisten?.();
  };
}

export const agentBridge = {
  isDesktop: isDesktopRuntime,

  async selectWorkspace(): Promise<string | null> {
    if (!isTauri()) throw new Error('Open Muse Studio desktop to choose a project folder.');
    const selected = await open({ directory: true, multiple: false, title: 'Choose project folder' });
    return typeof selected === 'string' ? selected : null;
  },

  async selectFiles(): Promise<string[]> {
    if (!isTauri()) throw new Error('File attachments are available in Muse Studio desktop.');
    const selected = await open({ multiple: true, title: 'Attach files to prompt' });
    if (!selected) return [];
    return (Array.isArray(selected) ? selected : [selected]).filter((path): path is string => typeof path === 'string');
  },

  async saveClipboardImage(data: Uint8Array): Promise<string> {
    if (!isTauri()) throw new Error('Pasting images into the composer is available in Muse Studio desktop.');
    return invoke('save_clipboard_image', { data: Array.from(data) });
  },

  async openWorkspace(workspace: string): Promise<void> {
    await invoke('open_workspace', { workspace });
  },

  async listDirectory(workspace: string, relativePath: string): Promise<DirectoryEntry[]> {
    if (!isTauri()) throw new Error('The file explorer is available in Muse Studio desktop.');
    return invoke('list_directory', { workspace, relativePath });
  },

  async readWorkspaceFile(workspace: string, path: string): Promise<Uint8Array> {
    if (!isTauri()) throw new Error('Local file preview is available in Muse Studio desktop.');
    const response = await invoke<ArrayBuffer | Uint8Array | number[]>('read_workspace_file', { workspace, path });
    if (response instanceof Uint8Array) return response;
    if (response instanceof ArrayBuffer) return new Uint8Array(response);
    return Uint8Array.from(response);
  },

  async openWorkspacePath(workspace: string, path: string): Promise<void> {
    if (!isTauri()) throw new Error('Opening files is available in Muse Studio desktop.');
    await invoke('open_workspace_path', { workspace, path });
  },

  async openExternalUrl(url: string): Promise<void> {
    if (!isTauri()) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    await invoke('open_external_url', { url });
  },

  async terminalRun(terminalId: string, workspace: string, cwd: string, command: string): Promise<void> {
    if (!isTauri()) throw new Error('The terminal is available in Muse Studio desktop.');
    await invoke('terminal_run', { terminalId, workspace, cwd, command });
  },

  async terminalKill(terminalId: string): Promise<void> {
    if (!isTauri()) return;
    await invoke('terminal_kill', { terminalId });
  },

  async gitStatus(workspace: string): Promise<string> {
    return invoke('git_status', { workspace });
  },

  async getWorkspaceChanges(workspace: string): Promise<ModifiedFile[]> {
    return invoke('get_workspace_changes', { workspace });
  },

  async sendPrompt(
    session: AgentSession,
    prompt: string,
    engine: AgentEngine,
    mode: AgentMode,
    settings: AgentSettings,
    attachments: string[],
  ): Promise<void> {
    if (!isTauri()) throw new Error('The browser preview cannot run local CLI tools. Open the Tauri desktop app.');
    if (!session.workspace) throw new Error('Choose a project folder first.');
    await invoke('send_prompt', {
      sessionId: session.id,
      cliSessionId: session.cliSessionId ?? null,
      workspace: session.workspace,
      prompt,
      attachments,
      engine,
      mode,
      museCliPath: settings.museCliPath,
      openCodeCliPath: settings.openCodeCliPath,
      openCodeEndpoint: settings.openCodeEndpoint,
      openCodeModel: settings.openCodeModel,
      openCodeConfiguredModel: settings.openCodeConfiguredModel,
    });
  },

  async stopExecution(sessionId: string): Promise<void> {
    await invoke('stop_execution', { sessionId });
  },

  async respondInteractive(params: {
    workspace: string;
    cliSessionId: string;
    requestId: string;
    kind: 'permission' | 'form';
    decision?: 'once' | 'always' | 'reject';
    answer?: Record<string, string | number | boolean | string[]>;
  }): Promise<void> {
    await invoke('respond_interactive', params);
  },

  async getOpenCodeStatus(): Promise<OpenCodeStatus> {
    return invoke('get_open_code_status');
  },

  async openCodeAuthLogin(openCodeCliPath: string): Promise<void> {
    return invoke('open_code_auth_login', { openCodeCliPath });
  },

  async listOpenCodeModels(openCodeCliPath: string, workspace: string): Promise<string[]> {
    return invoke('list_open_code_models', { openCodeCliPath, workspace });
  },

  async getMuseUsage(museCliPath: string, workspace: string): Promise<string> {
    return invoke('muse_usage', { museCliPath, workspace });
  },

  onStreamEvent(callback: (event: StreamEvent) => void): () => void {
    return registerListener('agent-stream', callback);
  },

  onRawLog(callback: (entry: RawLogEntry) => void): () => void {
    return registerListener('agent-raw-log', callback);
  },

  onTerminalOutput(callback: (event: TerminalOutputEvent) => void): () => void {
    return registerListener('terminal-output', callback);
  },

  onTerminalDone(callback: (event: TerminalDoneEvent) => void): () => void {
    return registerListener('terminal-done', callback);
  },

};
