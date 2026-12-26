/**
 * Dual-Engine Agent IPC Bridge Service Layer
 *
 * Unifies "Meta Muse Code CLI" (`muse`) and "OpenCode CLI" (`opencode`) behind
 * a single Electron IPC-compatible contract:
 *  - When packaged as a desktop app via Electron, calls route directly through
 *    `window.electronAPI`.
 *  - When running in browser / AI Studio preview mode, a stateful simulation
 *    engine produces realistic JSONL logs, approval gates, diffs, quota updates,
 *    and OpenCode provider/cost telemetry for both engines.
 */

export type AgentEngine = 'muse' | 'opencode';
export type MuseMode = 'fast' | 'wonder_full';
export type OpenCodeMode = 'default' | 'custom_local';
export type AgentMode = MuseMode | OpenCodeMode;
export type AppLanguage = 'en' | 'vi';

export type ExecutionStatus = 'idle' | 'running' | 'waiting_approval';
export type ApprovalAction = 'approve' | 'approve_all' | 'deny';
export type ApprovalStatus = 'pending' | 'approved' | 'approved_all' | 'denied';
export type FileChangeStatus = 'M' | 'A' | 'D';

export interface TokenUsage {
  used: number;
  total: number;
  resetDate: string;
}

export interface OpenCodeStatus {
  model: string;
  provider: string;
  estimatedCostUsd: number;
  sessionTokens: number;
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

export interface ApprovalRequest {
  id: string;
  sessionId: string;
  messageId: string;
  engine: AgentEngine;
  command: string;
  reason: string;
  risk: 'low' | 'medium' | 'high';
  targetPaths: string[];
  status: ApprovalStatus;
  timestamp: string;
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
  approval?: ApprovalRequest;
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
}

export type StreamEvent =
  | {
      type: 'message_start';
      sessionId: string;
      messageId: string;
      engine: AgentEngine;
      mode: AgentMode;
      timestamp: string;
    }
  | {
      type: 'text_delta';
      sessionId: string;
      messageId: string;
      delta: string;
    }
  | {
      type: 'log_step';
      sessionId: string;
      messageId: string;
      step: ExecutionLogStep;
    }
  | {
      type: 'approval_required';
      sessionId: string;
      messageId: string;
      approval: ApprovalRequest;
    }
  | {
      type: 'approval_resolved';
      sessionId: string;
      messageId: string;
      requestId: string;
      status: ApprovalStatus;
    }
  | {
      type: 'usage_updated';
      usage: TokenUsage;
    }
  | {
      type: 'opencode_status_updated';
      status: OpenCodeStatus;
    }
  | {
      type: 'message_complete';
      sessionId: string;
      messageId: string;
      tokensUsed: number;
      costUsd?: number;
      stopped?: boolean;
    }
  | {
      type: 'status_changed';
      sessionId: string;
      status: ExecutionStatus;
    };

export interface ElectronAPI {
  selectWorkspace(): Promise<string | null>;
  sendPrompt(
    sessionId: string,
    prompt: string,
    engine: AgentEngine,
    mode: string
  ): Promise<void>;
  stopExecution(sessionId: string): Promise<void>;
  getUsage(): Promise<TokenUsage>;
  getOpenCodeStatus?(): Promise<OpenCodeStatus>;
  respondApproval(requestId: string, action: ApprovalAction): Promise<void>;
  onStreamEvent(callback: (event: StreamEvent) => void): () => void;
  onRawLog(callback: (entry: RawLogEntry) => void): () => void;
  onFileChanged(callback: (file: ModifiedFile & { sessionId: string }) => void): () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export const DEFAULT_SETTINGS: AgentSettings = {
  language: 'en',
  autoScrollLogs: true,
  glowIntensity: 'vivid',
  defaultEngine: 'muse',
  defaultMuseMode: 'wonder_full',
  defaultOpenCodeMode: 'default',
  museCliPath: 'C:\\Users\\dev\\.muse\\bin\\muse.exe',
  openCodeCliPath: 'C:\\Users\\dev\\.opencode\\bin\\opencode.exe',
  openCodeEndpoint: 'http://localhost:11434/v1',
};

export const WORKSPACE_PRESETS = [
  'D:\\Projects\\my-app',
  'D:\\Projects\\commerce-api',
  'C:\\Users\\dev\\workspace\\opencode-plugins',
  'D:\\Labs\\realtime-sync-engine',
];

export const MODE_OPTIONS: Record<
  AgentEngine,
  Array<{ id: AgentMode; label: string; shortLabel: string }>
> = {
  muse: [
    { id: 'fast', label: 'Fast', shortLabel: 'Fast' },
    { id: 'wonder_full', label: 'Wonder Full', shortLabel: 'Wonder Full' },
  ],
  opencode: [
    { id: 'default', label: 'Default', shortLabel: 'Default' },
    { id: 'custom_local', label: 'Custom API / Local', shortLabel: 'Local' },
  ],
};

export function normalizeModeForEngine(engine: AgentEngine, mode?: string): AgentMode {
  if (engine === 'muse') {
    return mode === 'fast' ? 'fast' : 'wonder_full';
  }
  return mode === 'custom_local' ? 'custom_local' : 'default';
}

export function getModeLabel(engine: AgentEngine, mode?: AgentMode): string {
  const normalized = normalizeModeForEngine(engine, mode);
  const found = MODE_OPTIONS[engine].find((m) => m.id === normalized);
  return found?.label ?? normalized;
}

const hasElectronAPI = (): boolean =>
  typeof window !== 'undefined' && typeof window.electronAPI !== 'undefined';

export function isElectronRuntime(): boolean {
  return hasElectronAPI();
}

export function formatTokenCount(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2).replace(/\.00$/, '.0')}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return String(value);
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

// ---------------------------------------------------------------------------
// Realistic Seed Data for Dual-Engine Preview Mode
// ---------------------------------------------------------------------------

function makeTimeOffset(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getInitialSessions(): AgentSession[] {
  const defaultWorkspace = 'D:\\Projects\\my-app';

  return [
    {
      id: 'sess_auth_refactor',
      title: 'Refactor JWT auth & rate limiter',
      workspace: defaultWorkspace,
      updatedAt: makeTimeOffset(4),
      engine: 'muse',
      mode: 'wonder_full',
      modifiedFiles: [
        {
          path: 'src/middleware/auth.ts',
          status: 'M',
          additions: 34,
          deletions: 11,
          timestamp: makeTimeOffset(6),
          diff: `@@ -14,15 +14,38 @@ export async function verifySession(req: Request, res: Response, next: NextFunc
-  const token = req.headers.authorization?.replace('Bearer ', '');
-  if (!token) return res.status(401).json({ error: 'Unauthorized' });
-  try {
-    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
-    req.user = decoded;
-    return next();
-  } catch {
-    return res.status(401).json({ error: 'Invalid token' });
-  }
+  const header = req.headers.authorization;
+  if (!header?.startsWith('Bearer ')) {
+    return res.status(401).json({ error: 'Missing bearer token' });
+  }
+  const token = header.slice(7).trim();
+  try {
+    const decoded = jwt.verify(token, getSigningKey(), {
+      algorithms: ['HS256'],
+      issuer: 'my-app-api',
+      clockTolerance: 5,
+    });
+    if (typeof decoded === 'string' || !decoded.sub) {
+      return res.status(401).json({ error: 'Malformed token claims' });
+    }
+    req.user = { id: decoded.sub, role: decoded.role ?? 'member' };
+    return next();
+  } catch (err) {
+    const isExpired = err instanceof jwt.TokenExpiredError;
+    return res.status(401).json({
+      error: isExpired ? 'Token expired' : 'Invalid token signature',
+    });
+  }`,
        },
        {
          path: 'src/middleware/rateLimit.ts',
          status: 'A',
          additions: 52,
          deletions: 0,
          timestamp: makeTimeOffset(5),
          diff: `@@ -0,0 +1,52 @@
+import type { Request, Response, NextFunction } from 'express';
+
+interface Bucket {
+  count: number;
+  resetAt: number;
+}
+
+const WINDOW_MS = 60_000;
+const MAX_REQUESTS = 120;
+const buckets = new Map<string, Bucket>();
+
+export function slidingRateLimit(req: Request, res: Response, next: NextFunction) {
+  const key = req.ip ?? 'unknown';
+  const now = Date.now();
+  const current = buckets.get(key);
+
+  if (!current || now >= current.resetAt) {
+    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
+    res.setHeader('X-RateLimit-Remaining', String(MAX_REQUESTS - 1));
+    return next();
+  }
+
+  if (current.count >= MAX_REQUESTS) {
+    res.setHeader('Retry-After', String(Math.ceil((current.resetAt - now) / 1000)));
+    return res.status(429).json({ error: 'Too many requests' });
+  }
+
+  current.count += 1;
+  res.setHeader('X-RateLimit-Remaining', String(MAX_REQUESTS - current.count));
+  return next();
+}`,
        },
        {
          path: 'src/middleware/legacySession.ts',
          status: 'D',
          additions: 0,
          deletions: 48,
          timestamp: makeTimeOffset(4),
          diff: `@@ -1,48 +0,0 @@
-// Deprecated cookie-based session verifier replaced by auth.ts
-export function parseLegacyCookie(raw?: string) {
-  if (!raw) return null;
-  const parts = raw.split(';');
-  ...
-}`,
        },
      ],
      messages: [
        {
          id: 'msg_u1',
          role: 'user',
          content:
            'Tighten JWT verification in `src/middleware/auth.ts`, add a sliding-window rate limiter, and remove the deprecated `legacySession.ts` helper.',
          timestamp: makeTimeOffset(8),
          engine: 'muse',
          mode: 'wonder_full',
          attachments: ['src/middleware/auth.ts'],
        },
        {
          id: 'msg_a1',
          role: 'assistant',
          timestamp: makeTimeOffset(6),
          engine: 'muse',
          mode: 'wonder_full',
          tokensUsed: 18420,
          logs: [
            {
              id: 'step_1',
              timestamp: '09:10:12',
              kind: 'thinking',
              tool: 'planner',
              summary: 'Scanning auth middleware imports and call sites',
              args: { scope: 'src/middleware', depth: 2 },
              output: 'Found 3 files referencing verifySession and 1 unused legacy module.',
              durationMs: 240,
              status: 'success',
            },
            {
              id: 'step_2',
              timestamp: '09:10:13',
              kind: 'tool_call',
              tool: 'read_file',
              summary: 'Read src/middleware/auth.ts',
              args: { path: 'src/middleware/auth.ts' },
              output: 'Loaded 64 lines (2.1 KB)',
              durationMs: 85,
              status: 'success',
            },
            {
              id: 'step_3',
              timestamp: '09:10:15',
              kind: 'file_edit',
              tool: 'apply_patch',
              summary: 'Patched JWT algorithm pinning & claim validation in auth.ts',
              args: { path: 'src/middleware/auth.ts', hunks: 1, additions: 34, deletions: 11 },
              output: 'Patch applied cleanly.',
              durationMs: 140,
              status: 'success',
            },
            {
              id: 'step_4',
              timestamp: '09:10:16',
              kind: 'file_edit',
              tool: 'write_file',
              summary: 'Created src/middleware/rateLimit.ts',
              args: { path: 'src/middleware/rateLimit.ts', lines: 52 },
              output: 'File created.',
              durationMs: 110,
              status: 'success',
            },
            {
              id: 'step_5',
              timestamp: '09:10:18',
              kind: 'shell',
              tool: 'run_shell',
              summary: 'Run unit test suite for auth middleware',
              args: { command: 'npm test -- tests/auth.spec.ts' },
              output: 'PASS tests/auth.spec.ts (14 passed, 0 failed) in 1.18s',
              durationMs: 1180,
              status: 'success',
            },
          ],
          content: `I have hardened your JWT middleware and wired in an in-memory rate limiter.

### Summary of Changes
- **Algorithm pinning** in \`src/middleware/auth.ts\`: restricted verification to \`HS256\`, validated \`issuer\`, and added explicit \`TokenExpiredError\` handling.
- **Rate limiter** created at \`src/middleware/rateLimit.ts\`: enforces 120 requests / minute per IP and returns standard \`Retry-After\` and \`X-RateLimit-Remaining\` headers.
- **Removed** unused \`src/middleware/legacySession.ts\` (no remaining imports across the repo).

### Updated Verifier Snippet
\`\`\`typescript
const decoded = jwt.verify(token, getSigningKey(), {
  algorithms: ['HS256'],
  issuer: 'my-app-api',
  clockTolerance: 5,
});

if (typeof decoded === 'string' || !decoded.sub) {
  return res.status(401).json({ error: 'Malformed token claims' });
}
\`\`\`

### Next Step
Before I remove the legacy file from Git index and run coverage, approve the command below.`,
          approval: {
            id: 'req_initial_cleanup',
            sessionId: 'sess_auth_refactor',
            messageId: 'msg_a1',
            engine: 'muse',
            command: 'git rm src/middleware/legacySession.ts && npx vitest run --coverage',
            reason:
              'Modifies tracked Git index by removing legacySession.ts and executes full coverage suite against workspace.',
            risk: 'medium',
            targetPaths: ['src/middleware/legacySession.ts', 'tests/auth.spec.ts'],
            status: 'pending',
            timestamp: makeTimeOffset(4),
          },
        },
      ],
    },
    {
      id: 'sess_opencode_perf',
      title: 'Optimize SQL query plan & indexes',
      workspace: 'D:\\Projects\\commerce-api',
      updatedAt: makeTimeOffset(28),
      engine: 'opencode',
      mode: 'default',
      modifiedFiles: [
        {
          path: 'db/migrations/014_orders_index.sql',
          status: 'A',
          additions: 11,
          deletions: 0,
          timestamp: makeTimeOffset(29),
          diff: `@@ -0,0 +1,11 @@
+-- Composite partial index for dashboard order feed
+CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_tenant_created
+  ON orders (tenant_id, created_at DESC)
+  WHERE status IN ('paid', 'fulfilling', 'shipped');
+
+ANALYZE orders;`,
        },
      ],
      messages: [
        {
          id: 'msg_oc_u1',
          role: 'user',
          content:
            'Inspect `orders` list query latency and propose a safe composite index migration without locking writes.',
          timestamp: makeTimeOffset(31),
          engine: 'opencode',
          mode: 'default',
        },
        {
          id: 'msg_oc_a1',
          role: 'assistant',
          timestamp: makeTimeOffset(28),
          engine: 'opencode',
          mode: 'default',
          tokensUsed: 9460,
          costUsd: 0.08,
          logs: [
            {
              id: 'oc_step_1',
              timestamp: '06:55:08',
              kind: 'tool_call',
              tool: 'grep',
              summary: 'Located orders feed query in repositories/orders.ts',
              args: { pattern: 'FROM orders WHERE tenant_id', path: 'src/' },
              output: '1 match at src/repositories/orders.ts:44',
              durationMs: 74,
              status: 'success',
            },
            {
              id: 'oc_step_2',
              timestamp: '06:55:11',
              kind: 'file_edit',
              tool: 'patch',
              summary: 'Created non-blocking migration 014_orders_index.sql',
              args: { path: 'db/migrations/014_orders_index.sql', lines: 11 },
              output: 'Migration drafted cleanly.',
              durationMs: 112,
              status: 'success',
            },
          ],
          content: `Added a non-blocking composite index migration at \`db/migrations/014_orders_index.sql\` via **OpenCode** (\`claude-sonnet-4\` · OpenRouter).

\`\`\`sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_tenant_created
  ON orders (tenant_id, created_at DESC)
  WHERE status IN ('paid', 'fulfilling', 'shipped');
\`\`\`

- Uses \`CONCURRENTLY\` so live writes are not blocked during index build.
- Expected p95 scan drops from **184 ms** to **< 12 ms** on 2.1M rows.`,
        },
      ],
    },
    {
      id: 'sess_vite_bundle',
      title: 'Trim Vite production bundle size',
      workspace: defaultWorkspace,
      updatedAt: makeTimeOffset(95),
      engine: 'muse',
      mode: 'fast',
      modifiedFiles: [
        {
          path: 'vite.config.ts',
          status: 'M',
          additions: 14,
          deletions: 2,
          timestamp: makeTimeOffset(96),
          diff: `@@ -18,4 +18,16 @@ export default defineConfig({
+  build: {
+    rollupOptions: {
+      output: {
+        manualChunks: {
+          vendor: ['react', 'react-dom'],
+          icons: ['lucide-react'],
+        },
+      },
+    },
+  },`,
        },
      ],
      messages: [
        {
          id: 'msg_v1',
          role: 'user',
          content: 'Split vendor chunks in `vite.config.ts` so the main entry stays under 220 kB.',
          timestamp: makeTimeOffset(98),
          engine: 'muse',
          mode: 'fast',
        },
        {
          id: 'msg_v2',
          role: 'assistant',
          timestamp: makeTimeOffset(95),
          engine: 'muse',
          mode: 'fast',
          tokensUsed: 6210,
          content: `Configured \`manualChunks\` in \`vite.config.ts\` to isolate \`react\`/\`react-dom\` and \`lucide-react\` into cacheable vendor bundles.

\`\`\`bash
dist/assets/index-B9x2a.js    148.2 kB │ gzip: 44.6 kB
dist/assets/vendor-8Km1p.js   136.8 kB │ gzip: 43.1 kB
dist/assets/icons-4Tq9c.js     21.4 kB │ gzip:  7.8 kB
\`\`\`

Main application entry is now **148.2 kB** (67 kB under your 220 kB target).`,
        },
      ],
    },
    {
      id: 'sess_local_tests',
      title: 'Scaffold Vitest specs (Local Ollama)',
      workspace: 'C:\\Users\\dev\\workspace\\opencode-plugins',
      updatedAt: makeTimeOffset(240),
      engine: 'opencode',
      mode: 'custom_local',
      modifiedFiles: [],
      messages: [
        {
          id: 'msg_l1',
          role: 'user',
          content: 'Outline edge-case unit tests for our custom OpenCode plugin loader.',
          timestamp: makeTimeOffset(242),
          engine: 'opencode',
          mode: 'custom_local',
        },
        {
          id: 'msg_l2',
          role: 'assistant',
          timestamp: makeTimeOffset(240),
          engine: 'opencode',
          mode: 'custom_local',
          tokensUsed: 3820,
          costUsd: 0.0,
          content: `Generated offline using **Local API** (\`qwen2.5-coder:32b\` · \`localhost:11434\`).

- Test missing \`manifest.json\` throws typed \`PluginLoadError\`.
- Test duplicate tool registration rejects second plugin cleanly.
- Test timeout cancellation aborts pending subprocesses within 250 ms.`,
        },
      ],
    },
  ];
}

export function getInitialRawLogs(): RawLogEntry[] {
  return [
    {
      id: 'log_seed_1',
      sessionId: 'sess_auth_refactor',
      engine: 'muse',
      timestamp: '09:10:12',
      level: 'info',
      payload: JSON.stringify({
        event: 'session.ready',
        engine: 'muse',
        cli: 'muse-code',
        version: '2.4.1',
        workspace: 'D:\\Projects\\my-app',
      }),
    },
    {
      id: 'log_seed_2',
      sessionId: 'sess_auth_refactor',
      engine: 'muse',
      timestamp: '09:10:13',
      level: 'tool',
      payload: JSON.stringify({
        event: 'tool.call',
        engine: 'muse',
        tool: 'read_file',
        args: { path: 'src/middleware/auth.ts' },
        duration_ms: 85,
      }),
    },
    {
      id: 'log_seed_3',
      sessionId: 'sess_auth_refactor',
      engine: 'muse',
      timestamp: '09:10:15',
      level: 'tool',
      payload: JSON.stringify({
        event: 'file.patch',
        engine: 'muse',
        path: 'src/middleware/auth.ts',
        additions: 34,
        deletions: 11,
      }),
    },
    {
      id: 'log_seed_4',
      sessionId: 'sess_auth_refactor',
      engine: 'muse',
      timestamp: '09:10:20',
      level: 'warn',
      payload: JSON.stringify({
        event: 'approval.required',
        engine: 'muse',
        request_id: 'req_initial_cleanup',
        command: 'git rm src/middleware/legacySession.ts && npx vitest run --coverage',
        risk: 'medium',
      }),
    },
    {
      id: 'log_seed_oc_1',
      sessionId: 'sess_opencode_perf',
      engine: 'opencode',
      timestamp: '06:55:07',
      level: 'info',
      payload: JSON.stringify({
        event: 'opencode.session',
        engine: 'opencode',
        provider: 'openrouter',
        model: 'claude-sonnet-4',
        est_cost_usd: 0.08,
      }),
    },
    {
      id: 'log_seed_oc_2',
      sessionId: 'sess_opencode_perf',
      engine: 'opencode',
      timestamp: '06:55:08',
      level: 'tool',
      payload: JSON.stringify({
        event: 'tool.grep',
        engine: 'opencode',
        pattern: 'FROM orders WHERE tenant_id',
        matches: 1,
      }),
    },
    {
      id: 'log_seed_oc_3',
      sessionId: 'sess_opencode_perf',
      engine: 'opencode',
      timestamp: '06:55:11',
      level: 'stdout',
      payload: JSON.stringify({
        event: 'patch.applied',
        engine: 'opencode',
        file: 'db/migrations/014_orders_index.sql',
        additions: 11,
      }),
    },
  ];
}

// ---------------------------------------------------------------------------
// Internal Mock Simulation Runtime (active only when window.electronAPI absent)
// ---------------------------------------------------------------------------

type StreamListener = (event: StreamEvent) => void;
type RawLogListener = (entry: RawLogEntry) => void;
type FileChangedListener = (file: ModifiedFile & { sessionId: string }) => void;

const streamListeners = new Set<StreamListener>();
const rawLogListeners = new Set<RawLogListener>();
const fileListeners = new Set<FileChangedListener>();

let mockUsage: TokenUsage = {
  used: 157_500_000,
  total: 1_000_000_000,
  resetDate: 'Jan 1, 2027',
};

let mockOpenCodeStatus: OpenCodeStatus = {
  model: 'claude-sonnet-4',
  provider: 'OpenRouter',
  estimatedCostUsd: 0.42,
  sessionTokens: 13_280,
};

let autoApproveAllSession = false;
let workspaceCycleIndex = 0;

interface ActiveRun {
  sessionId: string;
  messageId: string;
  engine: AgentEngine;
  cancelled: boolean;
  timers: number[];
  approvalResolver?: (action: ApprovalAction) => void;
}

const activeRuns = new Map<string, ActiveRun>();

const pendingApprovalMeta = new Map<
  string,
  { sessionId: string; messageId: string; resolve: (action: ApprovalAction) => void }
>();

function emitStream(event: StreamEvent): void {
  streamListeners.forEach((fn) => fn(event));
}

function emitRawLog(
  sessionId: string,
  engine: AgentEngine,
  level: RawLogEntry['level'],
  payloadObj: Record<string, unknown>
): void {
  const entry: RawLogEntry = {
    id: uid('log'),
    sessionId,
    engine,
    timestamp: nowTimeString(),
    level,
    payload: JSON.stringify({ engine, ...payloadObj }),
  };
  rawLogListeners.forEach((fn) => fn(entry));
}

function emitFileChanged(sessionId: string, file: ModifiedFile): void {
  fileListeners.forEach((fn) => fn({ ...file, sessionId }));
}

function wait(run: ActiveRun, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (run.cancelled) {
      resolve(false);
      return;
    }
    const id = window.setTimeout(() => {
      resolve(!run.cancelled);
    }, ms);
    run.timers.push(id);
  });
}

function buildScenario(prompt: string, engine: AgentEngine, mode: AgentMode) {
  const lower = prompt.toLowerCase();
  const isOpenCode = engine === 'opencode';
  const isLocal = mode === 'custom_local';

  if (lower.includes('git status') || lower === 'git_status') {
    return {
      needsApproval: false,
      command: 'git status --short --branch',
      reason: 'Read-only repository inspection',
      risk: 'low' as const,
      targetPaths: ['.git/index'],
      tokens: isOpenCode ? 1420 : 1840,
      costUsd: isLocal ? 0 : isOpenCode ? 0.01 : undefined,
      fileEdit: null,
      steps: [
        {
          kind: 'shell' as const,
          tool: isOpenCode ? 'bash' : 'run_shell',
          summary: 'Inspect working tree status and active branch',
          args: { command: 'git status --short --branch' },
          output:
            '## main...origin/main\n M src/middleware/auth.ts\n A src/middleware/rateLimit.ts\n D src/middleware/legacySession.ts',
          durationMs: 138,
        },
      ],
      response: `### Working Tree Status
Active branch: **\`main\`** (tracking \`origin/main\`, up to date).

\`\`\`bash
 M src/middleware/auth.ts
 A src/middleware/rateLimit.ts
 D src/middleware/legacySession.ts
\`\`\`

- Checked via **${isOpenCode ? `OpenCode (${isLocal ? 'Local API' : 'OpenRouter'})` : 'Meta Muse Code CLI'}**.
- **1 modified**, **1 added**, and **1 deleted** file pending commit.`,
    };
  }

  if (lower.includes('clear cache') || lower.includes('cache')) {
    return {
      needsApproval: true,
      command: 'rm -rf .vite node_modules/.cache dist',
      reason: 'Deletes local build caches and compiled dist output directory.',
      risk: 'medium' as const,
      targetPaths: ['.vite/', 'node_modules/.cache/', 'dist/'],
      tokens: 2150,
      costUsd: isLocal ? 0 : isOpenCode ? 0.02 : undefined,
      fileEdit: null,
      steps: [
        {
          kind: 'tool_call' as const,
          tool: isOpenCode ? 'glob' : 'inspect_dir',
          summary: 'Calculate size of cache directories',
          args: { paths: ['.vite', 'node_modules/.cache', 'dist'] },
          output: 'Total reclaimable space: 142.8 MB across 3 directories.',
          durationMs: 112,
        },
      ],
      response: `Cache cleanup completed.

\`\`\`bash
Removed .vite/               (64.2 MB)
Removed node_modules/.cache/ (41.9 MB)
Removed dist/                (36.7 MB)
\`\`\`

Reclaimed **142.8 MB**. Your next dev or build pass will run cleanly.`,
    };
  }

  if (lower.includes('usage') || lower.includes('quota') || lower.includes('cost') || lower.includes('token')) {
    if (isOpenCode) {
      return {
        needsApproval: false,
        command: 'opencode stats --session',
        reason: 'Read-only OpenCode cost summary',
        risk: 'low' as const,
        targetPaths: [],
        tokens: 680,
        costUsd: 0,
        fileEdit: null,
        steps: [
          {
            kind: 'tool_call' as const,
            tool: 'provider_stats',
            summary: 'Read active provider & estimated session spend',
            args: { provider: isLocal ? 'Ollama Local' : mockOpenCodeStatus.provider },
            output: `Model: ${isLocal ? 'qwen2.5-coder:32b' : mockOpenCodeStatus.model} · Est. ${formatUsd(mockOpenCodeStatus.estimatedCostUsd)}`,
            durationMs: 165,
          },
        ],
        response: `### OpenCode Provider Snapshot
- **Provider:** \`${isLocal ? 'Local (Ollama)' : mockOpenCodeStatus.provider}\`
- **Active Model:** \`${isLocal ? 'qwen2.5-coder:32b' : mockOpenCodeStatus.model}\`
- **Estimated Session Cost:** **${isLocal ? '$0.00 (local)' : formatUsd(mockOpenCodeStatus.estimatedCostUsd)}**
- **Tokens Processed:** \`${mockOpenCodeStatus.sessionTokens.toLocaleString()}\``,
      };
    }

    const remaining = Math.max(0, mockUsage.total - mockUsage.used);
    const pct = ((remaining / mockUsage.total) * 100).toFixed(1);
    return {
      needsApproval: false,
      command: 'muse usage --json',
      reason: 'Read-only quota fetch',
      risk: 'low' as const,
      targetPaths: [],
      tokens: 920,
      costUsd: undefined,
      fileEdit: null,
      steps: [
        {
          kind: 'tool_call' as const,
          tool: 'get_usage',
          summary: 'Query Meta Muse Code CLI quota endpoint',
          args: { format: 'json' },
          output: `Remaining: ${formatTokenCount(remaining)} / ${formatTokenCount(mockUsage.total)} (${pct}%)`,
          durationMs: 210,
        },
      ],
      response: `### Meta Muse Token Quota
- **Remaining:** \`${formatTokenCount(remaining)}\` of \`${formatTokenCount(mockUsage.total)}\` (**${pct}%**)
- **Consumed this cycle:** \`${formatTokenCount(mockUsage.used)}\`
- **Next reset date:** ${mockUsage.resetDate}`,
    };
  }

  const slug = prompt
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join('')
    .toLowerCase();
  const targetFile = isOpenCode
    ? `src/lib/${slug || 'opencodeHelper'}.ts`
    : `src/features/${slug || 'museTask'}.ts`;

  return {
    needsApproval: true,
    command: `npm run lint && npx vitest run ${targetFile.replace('.ts', '.spec.ts')}`,
    reason: `Executes linter and verification tests after updating ${targetFile}.`,
    risk: 'low' as const,
    targetPaths: [targetFile, 'src/index.ts'],
    tokens: isOpenCode ? (isLocal ? 5420 : 8140) : mode === 'wonder_full' ? 12840 : 4920,
    costUsd: isLocal ? 0 : isOpenCode ? 0.06 : undefined,
    fileEdit: {
      path: targetFile,
      status: 'A' as FileChangeStatus,
      additions: 24,
      deletions: 0,
      timestamp: new Date().toISOString(),
      diff: `@@ -0,0 +1,24 @@
+// Generated by ${isOpenCode ? 'OpenCode CLI' : 'Meta Muse Code CLI'} (${mode})
+export interface ExecutionResult<T = unknown> {
+  ok: boolean;
+  engine: '${engine}';
+  data?: T;
+  durationMs: number;
+}
+
+export async function runTask(input: string): Promise<ExecutionResult<string>> {
+  const started = performance.now();
+  const cleaned = input.trim();
+  if (!cleaned) {
+    return { ok: false, engine: '${engine}', durationMs: 0 };
+  }
+  return {
+    ok: true,
+    engine: '${engine}',
+    data: \`Handled: \${cleaned}\`,
+    durationMs: Math.round(performance.now() - started),
+  };
+}`,
    },
    steps: [
      {
        kind: isOpenCode ? ('tool_call' as const) : ('thinking' as const),
        tool: isOpenCode ? 'grep' : 'planner',
        summary: isOpenCode
          ? `Scanning workspace symbols with OpenCode (${isLocal ? 'qwen2.5-coder:32b' : 'claude-sonnet-4'})`
          : `Planning changes in ${mode === 'wonder_full' ? 'Wonder Full' : 'Fast'} mode`,
        args: { engine, mode, objective: prompt.slice(0, 72) },
        output: 'Identified target module with zero breaking interface changes.',
        durationMs: isOpenCode ? 195 : mode === 'wonder_full' ? 420 : 160,
      },
      {
        kind: 'file_edit' as const,
        tool: isOpenCode ? 'patch' : 'write_file',
        summary: `Generated typed implementation at ${targetFile}`,
        args: { path: targetFile, lines: 24 },
        output: `Wrote ${targetFile} successfully.`,
        durationMs: 128,
      },
    ],
    response: `Drafted an implementation via **${isOpenCode ? 'OpenCode' : 'Meta Muse'}** (\`${getModeLabel(engine, mode)}\`) and saved it to \`${targetFile}\`.

### Implementation Preview
\`\`\`typescript
export async function runTask(input: string): Promise<ExecutionResult<string>> {
  const started = performance.now();
  const cleaned = input.trim();
  if (!cleaned) {
    return { ok: false, engine: '${engine}', durationMs: 0 };
  }
  return {
    ok: true,
    engine: '${engine}',
    data: \`Handled: \${cleaned}\`,
    durationMs: Math.round(performance.now() - started),
  };
}
\`\`\`

- Open **Inspector → Modified Files** on the right to review the exact unified diff.`,
  };
}

async function runMockGeneration(
  sessionId: string,
  prompt: string,
  engine: AgentEngine,
  mode: AgentMode
): Promise<void> {
  const messageId = uid('msg_a');
  const run: ActiveRun = {
    sessionId,
    messageId,
    engine,
    cancelled: false,
    timers: [],
  };
  activeRuns.set(sessionId, run);

  const normalizedMode = normalizeModeForEngine(engine, mode);
  const scenario = buildScenario(prompt, engine, normalizedMode);

  emitStream({ type: 'status_changed', sessionId, status: 'running' });
  emitStream({
    type: 'message_start',
    sessionId,
    messageId,
    engine,
    mode: normalizedMode,
    timestamp: new Date().toISOString(),
  });
  emitRawLog(sessionId, engine, 'info', {
    event: 'prompt.start',
    session_id: sessionId,
    mode: normalizedMode,
    prompt_chars: prompt.length,
    provider: engine === 'opencode' ? (normalizedMode === 'custom_local' ? 'ollama-local' : 'openrouter') : 'meta-muse',
  });

  for (const s of scenario.steps) {
    if (!(await wait(run, 360))) break;
    const step: ExecutionLogStep = {
      id: uid('step'),
      timestamp: nowTimeString(),
      kind: s.kind,
      tool: s.tool,
      summary: s.summary,
      args: s.args,
      output: s.output,
      durationMs: s.durationMs,
      status: 'success',
    };
    emitStream({ type: 'log_step', sessionId, messageId, step });
    emitRawLog(sessionId, engine, s.kind === 'shell' ? 'stdout' : 'tool', {
      event: `step.${s.kind}`,
      tool: s.tool,
      args: s.args,
      duration_ms: s.durationMs,
    });
  }

  if (run.cancelled) {
    finishCancelled(run);
    return;
  }

  if (scenario.needsApproval && !autoApproveAllSession) {
    const requestId = uid('req');
    const approval: ApprovalRequest = {
      id: requestId,
      sessionId,
      messageId,
      engine,
      command: scenario.command,
      reason: scenario.reason,
      risk: scenario.risk,
      targetPaths: scenario.targetPaths,
      status: 'pending',
      timestamp: new Date().toISOString(),
    };

    emitStream({ type: 'status_changed', sessionId, status: 'waiting_approval' });
    emitStream({ type: 'approval_required', sessionId, messageId, approval });
    emitRawLog(sessionId, engine, 'warn', {
      event: 'approval.required',
      request_id: requestId,
      command: scenario.command,
      risk: scenario.risk,
    });

    const decision = await new Promise<ApprovalAction>((resolve) => {
      run.approvalResolver = resolve;
      pendingApprovalMeta.set(requestId, { sessionId, messageId, resolve });
    });

    pendingApprovalMeta.delete(requestId);
    run.approvalResolver = undefined;

    if (run.cancelled) {
      finishCancelled(run);
      return;
    }

    if (decision === 'deny') {
      emitStream({
        type: 'log_step',
        sessionId,
        messageId,
        step: {
          id: uid('step'),
          timestamp: nowTimeString(),
          kind: 'shell',
          tool: engine === 'opencode' ? 'bash' : 'run_shell',
          summary: `Denied command: ${scenario.command}`,
          args: { command: scenario.command },
          output: 'Execution halted by user approval policy.',
          durationMs: 0,
          status: 'denied',
        },
      });
      emitStream({
        type: 'text_delta',
        sessionId,
        messageId,
        delta: `Command execution was **denied**. No changes were executed against \`${scenario.command}\`.`,
      });
      emitStream({
        type: 'message_complete',
        sessionId,
        messageId,
        tokensUsed: Math.round(scenario.tokens * 0.3),
        costUsd: scenario.costUsd ? Number((scenario.costUsd * 0.3).toFixed(2)) : scenario.costUsd,
      });
      emitStream({ type: 'status_changed', sessionId, status: 'idle' });
      activeRuns.delete(sessionId);
      return;
    }

    if (decision === 'approve_all') {
      autoApproveAllSession = true;
    }

    emitStream({ type: 'status_changed', sessionId, status: 'running' });
    emitRawLog(sessionId, engine, 'stdout', {
      event: 'approval.granted',
      request_id: requestId,
      action: decision,
      command: scenario.command,
    });

    if (await wait(run, 340)) {
      emitStream({
        type: 'log_step',
        sessionId,
        messageId,
        step: {
          id: uid('step'),
          timestamp: nowTimeString(),
          kind: 'shell',
          tool: engine === 'opencode' ? 'bash' : 'run_shell',
          summary: `Executed ${scenario.command}`,
          args: { command: scenario.command },
          output: 'Exit code 0 — verification succeeded.',
          durationMs: 610,
          status: 'success',
        },
      });
    }
  }

  if (scenario.fileEdit && !run.cancelled) {
    emitFileChanged(sessionId, scenario.fileEdit);
    emitRawLog(sessionId, engine, 'tool', {
      event: 'file.changed',
      path: scenario.fileEdit.path,
      status: scenario.fileEdit.status,
      additions: scenario.fileEdit.additions,
      deletions: scenario.fileEdit.deletions,
    });
  }

  const words = scenario.response.split(/(\s+)/);
  const chunkSize = normalizedMode === 'wonder_full' ? 3 : 5;
  for (let i = 0; i < words.length; i += chunkSize) {
    if (!(await wait(run, normalizedMode === 'wonder_full' ? 28 : 18))) {
      finishCancelled(run);
      return;
    }
    emitStream({
      type: 'text_delta',
      sessionId,
      messageId,
      delta: words.slice(i, i + chunkSize).join(''),
    });
  }

  if (engine === 'muse') {
    mockUsage = {
      ...mockUsage,
      used: Math.min(mockUsage.total, mockUsage.used + scenario.tokens * 120),
    };
    emitStream({ type: 'usage_updated', usage: { ...mockUsage } });
  } else {
    mockOpenCodeStatus = {
      model: normalizedMode === 'custom_local' ? 'qwen2.5-coder:32b' : 'claude-sonnet-4',
      provider: normalizedMode === 'custom_local' ? 'Ollama Local' : 'OpenRouter',
      estimatedCostUsd: Number(
        (mockOpenCodeStatus.estimatedCostUsd + (scenario.costUsd ?? 0)).toFixed(2)
      ),
      sessionTokens: mockOpenCodeStatus.sessionTokens + scenario.tokens,
    };
    emitStream({ type: 'opencode_status_updated', status: { ...mockOpenCodeStatus } });
  }

  emitRawLog(sessionId, engine, 'info', {
    event: 'prompt.complete',
    tokens_used: scenario.tokens,
    ...(engine === 'opencode'
      ? { est_cost_usd: mockOpenCodeStatus.estimatedCostUsd, model: mockOpenCodeStatus.model }
      : { quota_remaining: mockUsage.total - mockUsage.used }),
  });

  emitStream({
    type: 'message_complete',
    sessionId,
    messageId,
    tokensUsed: scenario.tokens,
    costUsd: scenario.costUsd,
  });
  emitStream({ type: 'status_changed', sessionId, status: 'idle' });
  activeRuns.delete(sessionId);
}

function finishCancelled(run: ActiveRun): void {
  run.timers.forEach((id) => window.clearTimeout(id));
  emitRawLog(run.sessionId, run.engine, 'warn', {
    event: 'prompt.stopped',
    session_id: run.sessionId,
  });
  emitStream({
    type: 'message_complete',
    sessionId: run.sessionId,
    messageId: run.messageId,
    tokensUsed: 0,
    stopped: true,
  });
  emitStream({ type: 'status_changed', sessionId: run.sessionId, status: 'idle' });
  activeRuns.delete(run.sessionId);
}

// ---------------------------------------------------------------------------
// Public Unified Bridge API (Electron IPC Ready)
// ---------------------------------------------------------------------------

export const agentBridge = {
  isElectron(): boolean {
    return hasElectronAPI();
  },

  async selectWorkspace(): Promise<string | null> {
    if (hasElectronAPI()) {
      return window.electronAPI!.selectWorkspace();
    }
    await new Promise((r) => setTimeout(r, 140));
    workspaceCycleIndex = (workspaceCycleIndex + 1) % WORKSPACE_PRESETS.length;
    return WORKSPACE_PRESETS[workspaceCycleIndex];
  },

  async sendPrompt(
    sessionId: string,
    prompt: string,
    engine: AgentEngine,
    mode: string
  ): Promise<void> {
    if (hasElectronAPI()) {
      return window.electronAPI!.sendPrompt(sessionId, prompt, engine, mode);
    }
    void runMockGeneration(sessionId, prompt, engine, normalizeModeForEngine(engine, mode));
  },

  async stopExecution(sessionId: string): Promise<void> {
    if (hasElectronAPI()) {
      return window.electronAPI!.stopExecution(sessionId);
    }
    const run = activeRuns.get(sessionId);
    if (!run) return;
    run.cancelled = true;
    run.timers.forEach((id) => window.clearTimeout(id));
    if (run.approvalResolver) {
      run.approvalResolver('deny');
    } else {
      finishCancelled(run);
    }
  },

  async getUsage(): Promise<TokenUsage> {
    if (hasElectronAPI()) {
      return window.electronAPI!.getUsage();
    }
    await new Promise((r) => setTimeout(r, 240));
    return { ...mockUsage };
  },

  async getOpenCodeStatus(mode: OpenCodeMode = 'default'): Promise<OpenCodeStatus> {
    if (hasElectronAPI() && window.electronAPI!.getOpenCodeStatus) {
      return window.electronAPI!.getOpenCodeStatus();
    }
    await new Promise((r) => setTimeout(r, 220));
    if (mode === 'custom_local') {
      return {
        model: 'qwen2.5-coder:32b',
        provider: 'Ollama Local',
        estimatedCostUsd: 0,
        sessionTokens: mockOpenCodeStatus.sessionTokens,
      };
    }
    return { ...mockOpenCodeStatus };
  },

  async respondApproval(requestId: string, action: ApprovalAction): Promise<void> {
    if (hasElectronAPI()) {
      return window.electronAPI!.respondApproval(requestId, action);
    }
    const status: ApprovalStatus =
      action === 'approve'
        ? 'approved'
        : action === 'approve_all'
        ? 'approved_all'
        : 'denied';

    const pending = pendingApprovalMeta.get(requestId);
    if (pending) {
      emitStream({
        type: 'approval_resolved',
        sessionId: pending.sessionId,
        messageId: pending.messageId,
        requestId,
        status,
      });
      pending.resolve(action);
      return;
    }

    if (requestId === 'req_initial_cleanup') {
      if (action === 'approve_all') {
        autoApproveAllSession = true;
      }
      emitStream({
        type: 'approval_resolved',
        sessionId: 'sess_auth_refactor',
        messageId: 'msg_a1',
        requestId,
        status,
      });
      emitRawLog('sess_auth_refactor', 'muse', action === 'deny' ? 'warn' : 'stdout', {
        event: action === 'deny' ? 'approval.denied' : 'approval.granted',
        request_id: requestId,
        action,
        command: 'git rm src/middleware/legacySession.ts && npx vitest run --coverage',
      });
      if (action !== 'deny') {
        emitStream({
          type: 'log_step',
          sessionId: 'sess_auth_refactor',
          messageId: 'msg_a1',
          step: {
            id: uid('step'),
            timestamp: nowTimeString(),
            kind: 'shell',
            tool: 'run_shell',
            summary: 'Removed legacySession.ts & ran Vitest coverage',
            args: { command: 'git rm src/middleware/legacySession.ts && npx vitest run --coverage' },
            output: "rm 'src/middleware/legacySession.ts'\nCoverage: 94.6% statements · 18 tests passed.",
            durationMs: 1420,
            status: 'success',
          },
        });
      }
    }
  },

  onStreamEvent(callback: StreamListener): () => void {
    if (hasElectronAPI()) {
      return window.electronAPI!.onStreamEvent(callback);
    }
    streamListeners.add(callback);
    return () => streamListeners.delete(callback);
  },

  onRawLog(callback: RawLogListener): () => void {
    if (hasElectronAPI()) {
      return window.electronAPI!.onRawLog(callback);
    }
    rawLogListeners.add(callback);
    return () => rawLogListeners.delete(callback);
  },

  onFileChanged(callback: FileChangedListener): () => void {
    if (hasElectronAPI()) {
      return window.electronAPI!.onFileChanged(callback);
    }
    fileListeners.add(callback);
    return () => fileListeners.delete(callback);
  },

  resetApprovalMemory(): void {
    autoApproveAllSession = false;
  },
};
