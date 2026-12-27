import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import { agentBridge, type DirectoryEntry } from '../../services/agentBridge';
import { FileGlyph } from './FileGlyph';

interface FileExplorerProps {
  workspace: string;
  refreshKey: number;
  onOpenFile: (entry: DirectoryEntry) => void;
  t: Translations;
}

export function FileExplorer({ workspace, refreshKey, onOpenFile, t }: FileExplorerProps) {
  const [cache, setCache] = useState<Record<string, DirectoryEntry[]>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const fetchDir = useCallback(
    async (path: string) => {
      setLoading((prev) => {
        const next = new Set(prev);
        next.add(path);
        return next;
      });
      try {
        const entries = await agentBridge.listDirectory(workspace, path);
        setCache((prev) => ({ ...prev, [path]: entries }));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      } finally {
        setLoading((prev) => {
          const next = new Set(prev);
          next.delete(path);
          return next;
        });
      }
    },
    [workspace]
  );

  useEffect(() => {
    setCache({});
    setExpanded(new Set());
    setError(null);
    void fetchDir('');
  }, [fetchDir, refreshKey]);

  const refreshRoot = () => {
    setCache({});
    setExpanded(new Set());
    setError(null);
    void fetchDir('');
  };

  const toggleDir = (path: string) => {
    if (expanded.has(path)) {
      setExpanded((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
      return;
    }
    setExpanded((prev) => new Set(prev).add(path));
    if (cache[path] === undefined) {
      void fetchDir(path);
    }
  };

  const renderEntry = (entry: DirectoryEntry, depth: number) => {
    const isExpanded = entry.isDir && expanded.has(entry.path);
    const paddingLeft = 8 + depth * 12;
    const children = entry.isDir && isExpanded ? cache[entry.path] : undefined;
    const isLoading = entry.isDir && isExpanded && loading.has(entry.path);

    return (
      <div key={entry.path}>
        <button
          type="button"
          onClick={() => (entry.isDir ? toggleDir(entry.path) : onOpenFile(entry))}
          style={{ paddingLeft }}
          title={entry.path}
          className="flex w-full items-center gap-1.5 py-[3px] pr-2 text-left text-[12.5px] text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-slate-100 focus-visible:outline-none focus-visible:bg-slate-800/70"
        >
          {entry.isDir ? (
            isExpanded ? (
              <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" />
            ) : (
              <ChevronRight className="h-3 w-3 shrink-0 text-slate-500" />
            )
          ) : (
            <span className="w-3 shrink-0" />
          )}
          <FileGlyph name={entry.name} isDir={entry.isDir} open={isExpanded} />
          <span className="min-w-0 flex-1 truncate">{entry.name}</span>
        </button>

        {entry.isDir && isExpanded && (
          <div>
            {isLoading && (
              <div
                style={{ paddingLeft: paddingLeft + 20 }}
                className="flex items-center gap-1.5 py-1 text-[11px] text-slate-500"
              >
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>{t.loading}</span>
              </div>
            )}
            {!isLoading && children && children.length === 0 && (
              <div
                style={{ paddingLeft: paddingLeft + 20 }}
                className="py-1 text-[11px] italic text-slate-600"
              >
                {t.emptyFolder}
              </div>
            )}
            {!isLoading && children?.map((child) => renderEntry(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const rootEntries = cache[''];
  const isRootLoading = loading.has('');

  return (
    <aside className="glass-panel flex h-full w-[240px] shrink-0 flex-col border-r border-slate-700/35 xl:w-[260px]">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-slate-800/70 px-2.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
          {t.explorerTitle}
        </span>
        <button
          type="button"
          onClick={refreshRoot}
          title={t.refreshExplorer}
          aria-label={t.refreshExplorer}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200"
        >
          <RefreshCw className={`h-3 w-3 ${isRootLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto py-1.5">
        {error && (
          <div className="mx-2 rounded border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[11px] text-rose-300">
            <div className="break-words">{error}</div>
            <button
              type="button"
              onClick={refreshRoot}
              className="mt-1 text-[10.5px] font-medium underline hover:text-rose-200"
            >
              {t.retry}
            </button>
          </div>
        )}
        {!error && rootEntries === undefined && (
          <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t.loading}</span>
          </div>
        )}
        {!error && rootEntries && rootEntries.length === 0 && (
          <div className="px-3 py-2 text-[11.5px] italic text-slate-600">{t.emptyFolder}</div>
        )}
        {!error && rootEntries?.map((entry) => renderEntry(entry, 0))}
      </div>
    </aside>
  );
}
