import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import type { Translations } from '../../i18n/translations';
import { getFileExtension } from '../../utils/fileTypes';
import { WorkspaceError } from './WorkspaceStatus';

interface SpreadsheetPreviewProps {
  bytes: Uint8Array;
  fileName: string;
  t: Translations;
}

const MAX_RENDER_ROWS = 800;
const MAX_RENDER_COLS = 80;

export function SpreadsheetPreview({ bytes, fileName, t }: SpreadsheetPreviewProps) {
  const workbook = useMemo(() => {
    try {
      const extension = getFileExtension(fileName);
      if (extension === 'csv' || extension === 'tsv') {
        const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
        return XLSX.read(text, { type: 'string' });
      }
      return XLSX.read(bytes, { type: 'array' });
    } catch {
      return null;
    }
  }, [bytes, fileName]);

  const [sheetIndex, setSheetIndex] = useState(0);

  useEffect(() => {
    setSheetIndex(0);
  }, [workbook]);

  if (!workbook || workbook.SheetNames.length === 0) {
    return <WorkspaceError message={t.workbookLoadFailed} />;
  }

  const safeIndex = Math.min(sheetIndex, workbook.SheetNames.length - 1);
  const sheetName = workbook.SheetNames[safeIndex];
  const sheet = workbook.Sheets[sheetName];
  const allRows = sheet
    ? (XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' }) as unknown as unknown[][])
    : [];
  const rows = allRows.slice(0, MAX_RENDER_ROWS).map((row) => row.slice(0, MAX_RENDER_COLS));
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const truncated = allRows.length > MAX_RENDER_ROWS || allRows.some((row) => row.length > MAX_RENDER_COLS);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0b0f17]">
      {workbook.SheetNames.length > 1 && (
        <div className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-800/70 bg-[#080c14]/80 px-2">
          {workbook.SheetNames.map((name, index) => (
            <button
              key={name}
              type="button"
              onClick={() => setSheetIndex(index)}
              className={`shrink-0 rounded px-2.5 py-1 text-[11.5px] transition-colors ${
                index === safeIndex
                  ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-inset ring-emerald-400/30'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto">
        {rows.length === 0 || columnCount === 0 ? (
          <div className="flex h-full items-center justify-center text-[12px] text-slate-500">
            {t.emptySheet}
          </div>
        ) : (
          <table className="w-max border-collapse text-left text-[12px]">
            <thead>
              {rows.slice(0, 1).map((row, rowIndex) => (
                <tr key={`head-${rowIndex}`}>
                  <th className="sticky left-0 top-0 z-20 w-10 border border-slate-700/70 bg-slate-900 px-2 py-1.5 text-center font-mono text-[10.5px] font-normal text-slate-500">
                    #
                  </th>
                  {Array.from({ length: columnCount }).map((_, colIndex) => (
                    <th
                      key={colIndex}
                      className="sticky top-0 z-10 max-w-[360px] border border-slate-700/70 bg-slate-900 px-2.5 py-1.5 font-semibold text-slate-200"
                    >
                      <div className="truncate" title={String(row[colIndex] ?? '')}>
                        {String(row[colIndex] ?? '')}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.slice(1).map((row, dataIndex) => (
                <tr key={dataIndex} className="odd:bg-slate-900/25 hover:bg-slate-800/40">
                  <td className="sticky left-0 z-[1] border border-slate-800/80 bg-[#0b0f17] px-2 py-1.5 text-center font-mono text-[10.5px] text-slate-600 tabular-nums">
                    {dataIndex + 1}
                  </td>
                  {Array.from({ length: columnCount }).map((_, colIndex) => {
                    const value = row[colIndex];
                    const text = value === null || value === undefined ? '' : String(value);
                    return (
                      <td
                        key={colIndex}
                        title={text}
                        className="max-w-[360px] whitespace-pre-wrap break-words border border-slate-800/80 px-2.5 py-1.5 align-top text-slate-300"
                      >
                        {text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {truncated && (
        <div className="shrink-0 border-t border-slate-800/70 bg-amber-500/5 px-3 py-1.5 text-[11px] text-amber-300/90">
          {t.tableTruncated}
        </div>
      )}
    </div>
  );
}
