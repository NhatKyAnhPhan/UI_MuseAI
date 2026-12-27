export type FileCategory =
  | 'code'
  | 'markdown'
  | 'image'
  | 'pdf'
  | 'spreadsheet'
  | 'word'
  | 'presentation'
  | 'legacy-office'
  | 'audio'
  | 'video'
  | 'binary';

export interface FileTypeInfo {
  category: FileCategory;
  language?: string;
  label: string;
}

interface CodeInfo {
  language: string;
  label: string;
}

const CODE_EXTENSIONS: Record<string, CodeInfo> = {
  ts: { language: 'typescript', label: 'TS' },
  mts: { language: 'typescript', label: 'TS' },
  cts: { language: 'typescript', label: 'TS' },
  tsx: { language: 'typescript', label: 'TSX' },
  js: { language: 'javascript', label: 'JS' },
  mjs: { language: 'javascript', label: 'JS' },
  cjs: { language: 'javascript', label: 'JS' },
  jsx: { language: 'javascript', label: 'JSX' },
  json: { language: 'json', label: 'JSON' },
  jsonc: { language: 'json', label: 'JSONC' },
  css: { language: 'css', label: 'CSS' },
  scss: { language: 'scss', label: 'SCSS' },
  less: { language: 'less', label: 'LESS' },
  html: { language: 'xml', label: 'HTML' },
  htm: { language: 'xml', label: 'HTML' },
  xml: { language: 'xml', label: 'XML' },
  vue: { language: 'xml', label: 'VUE' },
  svelte: { language: 'xml', label: 'SVELTE' },
  rs: { language: 'rust', label: 'RS' },
  py: { language: 'python', label: 'PY' },
  pyw: { language: 'python', label: 'PY' },
  java: { language: 'java', label: 'JAVA' },
  kt: { language: 'kotlin', label: 'KT' },
  kts: { language: 'kotlin', label: 'KTS' },
  c: { language: 'c', label: 'C' },
  h: { language: 'c', label: 'H' },
  cpp: { language: 'cpp', label: 'C++' },
  cc: { language: 'cpp', label: 'C++' },
  cxx: { language: 'cpp', label: 'C++' },
  hpp: { language: 'cpp', label: 'HPP' },
  hh: { language: 'cpp', label: 'HPP' },
  hxx: { language: 'cpp', label: 'HPP' },
  cs: { language: 'csharp', label: 'C#' },
  go: { language: 'go', label: 'GO' },
  rb: { language: 'ruby', label: 'RB' },
  php: { language: 'php', label: 'PHP' },
  swift: { language: 'swift', label: 'SWIFT' },
  sh: { language: 'bash', label: 'SH' },
  bash: { language: 'bash', label: 'BASH' },
  zsh: { language: 'bash', label: 'ZSH' },
  ps1: { language: 'powershell', label: 'PS1' },
  psm1: { language: 'powershell', label: 'PSM1' },
  bat: { language: 'dos', label: 'BAT' },
  cmd: { language: 'dos', label: 'CMD' },
  sql: { language: 'sql', label: 'SQL' },
  yaml: { language: 'yaml', label: 'YAML' },
  yml: { language: 'yaml', label: 'YML' },
  toml: { language: 'ini', label: 'TOML' },
  ini: { language: 'ini', label: 'INI' },
  cfg: { language: 'ini', label: 'CFG' },
  conf: { language: 'ini', label: 'CONF' },
  env: { language: 'ini', label: 'ENV' },
  properties: { language: 'ini', label: 'PROP' },
  editorconfig: { language: 'ini', label: 'INI' },
  gitignore: { language: 'ini', label: 'GIT' },
  dockerignore: { language: 'ini', label: 'DOCKER' },
  lua: { language: 'lua', label: 'LUA' },
  dart: { language: 'dart', label: 'DART' },
  gradle: { language: 'groovy', label: 'GRADLE' },
  proto: { language: 'protobuf', label: 'PROTO' },
  diff: { language: 'diff', label: 'DIFF' },
  patch: { language: 'diff', label: 'PATCH' },
  txt: { language: 'plaintext', label: 'TXT' },
  log: { language: 'plaintext', label: 'LOG' },
};

const SPECIAL_FILENAMES: Record<string, CodeInfo> = {
  dockerfile: { language: 'dockerfile', label: 'DOCKER' },
  containerfile: { language: 'dockerfile', label: 'DOCKER' },
  makefile: { language: 'makefile', label: 'MAKE' },
  gnumakefile: { language: 'makefile', label: 'MAKE' },
  cmakelists: { language: 'makefile', label: 'CMAKE' },
};

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif', 'svg']);
const SPREADSHEET_EXTENSIONS = new Set(['xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'csv', 'tsv']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'ogv', 'mov']);
const BINARY_EXTENSIONS = new Set([
  'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz',
  'exe', 'dll', 'so', 'dylib', 'bin', 'dat', 'class', 'jar', 'wasm', 'o', 'obj', 'lib', 'pdb',
  'ttf', 'otf', 'woff', 'woff2', 'eot', 'psd', 'ai', 'sketch', 'fig',
]);

const MIME_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  flac: 'audio/flac',
  aac: 'audio/aac',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  pdf: 'application/pdf',
};

export function getFileExtension(name: string): string {
  const lower = name.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0 || dot === lower.length - 1) return '';
  return lower.slice(dot + 1);
}

export function getFileTypeInfo(fileName: string): FileTypeInfo {
  const baseName = (fileName.split(/[\\/]/).pop() || fileName).toLowerCase();
  const extension = getFileExtension(baseName);

  const special = SPECIAL_FILENAMES[baseName] ?? SPECIAL_FILENAMES[baseName.replace(/\.[^.]+$/, '')];
  if (special && !extension) {
    return { category: 'code', language: special.language, label: special.label };
  }

  if (extension === 'md' || extension === 'mdx' || extension === 'markdown') {
    return { category: 'markdown', language: 'markdown', label: 'MD' };
  }
  if (extension === 'pdf') {
    return { category: 'pdf', label: 'PDF' };
  }
  if (IMAGE_EXTENSIONS.has(extension)) {
    return { category: 'image', label: extension.toUpperCase() };
  }
  if (SPREADSHEET_EXTENSIONS.has(extension)) {
    return { category: 'spreadsheet', label: extension.toUpperCase() };
  }
  if (extension === 'docx') {
    return { category: 'word', label: 'DOCX' };
  }
  if (extension === 'pptx') {
    return { category: 'presentation', label: 'PPTX' };
  }
  if (extension === 'doc' || extension === 'ppt' || extension === 'rtf') {
    return { category: 'legacy-office', label: extension.toUpperCase() };
  }
  if (AUDIO_EXTENSIONS.has(extension)) {
    return { category: 'audio', label: extension.toUpperCase() };
  }
  if (VIDEO_EXTENSIONS.has(extension)) {
    return { category: 'video', label: extension.toUpperCase() };
  }
  if (BINARY_EXTENSIONS.has(extension)) {
    return { category: 'binary', label: extension.toUpperCase() };
  }
  const code = CODE_EXTENSIONS[extension];
  if (code) {
    return { category: 'code', language: code.language, label: code.label };
  }
  if (special) {
    return { category: 'code', language: special.language, label: special.label };
  }
  return {
    category: 'code',
    language: 'plaintext',
    label: extension ? extension.toUpperCase().slice(0, 5) : 'TXT',
  };
}

export function mimeForFile(fileName: string): string {
  const extension = getFileExtension(fileName);
  return MIME_TYPES[extension] ?? 'application/octet-stream';
}

export function isPreviewDocument(fileName: string): boolean {
  const category = getFileTypeInfo(fileName).category;
  return category !== 'code';
}

export function looksBinary(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 8192));
  if (sample.length === 0) return false;
  let suspicious = 0;
  for (const byte of sample) {
    if (byte === 0) return true;
    if (byte < 7 || (byte > 13 && byte < 32 && byte !== 27)) {
      suspicious += 1;
    }
  }
  return suspicious / sample.length > 0.3;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
