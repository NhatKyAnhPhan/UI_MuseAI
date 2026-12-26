import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

const JS_KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'try',
  'catch',
  'async',
  'await',
  'export',
  'import',
  'from',
  'type',
  'interface',
  'new',
  'typeof',
  'default',
  'true',
  'false',
  'null',
  'undefined',
  'class',
  'extends',
  'for',
  'of',
  'in',
  'throw',
  'instanceof',
]);

const BASH_COMMANDS = new Set([
  'git',
  'rm',
  'npm',
  'npx',
  'vitest',
  'node',
  'cd',
  'ls',
  'cat',
  'mkdir',
  'echo',
  'Removed',
]);

function highlightLine(line: string, lang: string): React.ReactNode[] {
  const lowerLang = lang.toLowerCase();
  if (lowerLang === 'bash' || lowerLang === 'sh' || lowerLang === 'shell') {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('#')) {
      return [<span key="c" className="text-slate-500 italic">{line}</span>];
    }
    if (/^\s*([MAD])\s/.test(line)) {
      const match = line.match(/^(\s*)([MAD])(\s+)(.*)$/);
      if (match) {
        const badgeColor =
          match[2] === 'A'
            ? 'text-emerald-400 font-semibold'
            : match[2] === 'D'
            ? 'text-rose-400 font-semibold'
            : 'text-amber-400 font-semibold';
        return [
          match[1],
          <span key="s" className={badgeColor}>{match[2]}</span>,
          match[3],
          <span key="p" className="text-slate-200">{match[4]}</span>,
        ];
      }
    }
    const tokens = line.split(/(\s+)/);
    return tokens.map((tok, i) => {
      if (BASH_COMMANDS.has(tok)) {
        return <span key={i} className="text-cyan-300 font-medium">{tok}</span>;
      }
      if (tok.startsWith('--') || (tok.startsWith('-') && tok.length > 1)) {
        return <span key={i} className="text-violet-300">{tok}</span>;
      }
      if (/^\d+(\.\d+)?$/.test(tok)) {
        return <span key={i} className="text-amber-300">{tok}</span>;
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  }

  // Lightweight TypeScript / JS / JSON tokenizer (safe React nodes)
  const regex =
    /(\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('//')) {
      parts.push(<span key={keyIdx++} className="text-slate-500 italic">{tok}</span>);
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      parts.push(<span key={keyIdx++} className="text-emerald-300">{tok}</span>);
    } else if (/^\d/.test(tok)) {
      parts.push(<span key={keyIdx++} className="text-amber-300">{tok}</span>);
    } else if (JS_KEYWORDS.has(tok)) {
      parts.push(<span key={keyIdx++} className="text-violet-300 font-medium">{tok}</span>);
    } else if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) {
      parts.push(<span key={keyIdx++} className="text-cyan-300">{tok}</span>);
    } else {
      parts.push(<React.Fragment key={keyIdx++}>{tok}</React.Fragment>);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored cleanly inside restricted sandboxes
    }
  };

  const lines = code.replace(/\n$/, '').split('\n');

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-slate-700/60 bg-[#080c14]/90">
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/65 px-3 py-1.5">
        <span className="font-mono text-[11px] font-medium text-slate-400">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title="Copy code"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-relaxed text-slate-200">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="whitespace-pre">
              {highlightLine(line, language)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={idx++} className="font-semibold text-slate-100">
          {renderInline(token.slice(2, -2))}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={idx++}
          className="rounded bg-slate-800/85 px-1.5 py-0.5 font-mono text-[12px] text-cyan-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={idx++} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    last = tokenRegex.lastIndex;
  }

  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

export function MarkdownRenderer({ content, isStreaming }: MarkdownRendererProps) {
  const segments: Array<
    { type: 'code'; language: string; value: string } | { type: 'text'; value: string }
  > = [];

  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      language: match[1] || 'text',
      value: match[2],
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-2.5 text-[14px] leading-relaxed text-slate-200/95">
      {segments.map((seg, sIdx) => {
        if (seg.type === 'code') {
          return <CodeBlock key={sIdx} language={seg.language} code={seg.value} />;
        }

        const blocks = seg.value.split(/\n{2,}/);
        return (
          <React.Fragment key={sIdx}>
            {blocks.map((block, bIdx) => {
              const trimmed = block.trim();
              if (!trimmed) return null;

              const lines = trimmed.split('\n');
              const isLastBlock =
                sIdx === segments.length - 1 && bIdx === blocks.length - 1;

              if (lines.every((l) => l.trim().startsWith('- ') || l.trim().startsWith('* '))) {
                return (
                  <ul key={bIdx} className="space-y-1.5 pl-4 text-slate-300">
                    {lines.map((item, i) => (
                      <li key={i} className="list-disc marker:text-cyan-400/70">
                        {renderInline(item.trim().slice(2))}
                      </li>
                    ))}
                  </ul>
                );
              }

              if (trimmed.startsWith('### ')) {
                return (
                  <h3
                    key={bIdx}
                    className="pt-1 text-[14px] font-semibold tracking-tight text-slate-100"
                  >
                    {renderInline(trimmed.slice(4))}
                  </h3>
                );
              }

              if (trimmed.startsWith('## ')) {
                return (
                  <h2
                    key={bIdx}
                    className="pt-1 text-[15px] font-semibold tracking-tight text-slate-100"
                  >
                    {renderInline(trimmed.slice(3))}
                  </h2>
                );
              }

              return (
                <p key={bIdx} className="whitespace-pre-wrap text-slate-300">
                  {renderInline(trimmed)}
                  {isStreaming && isLastBlock ? <span className="stream-cursor" /> : null}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
      {isStreaming && segments.length === 0 ? <span className="stream-cursor" /> : null}
    </div>
  );
}
