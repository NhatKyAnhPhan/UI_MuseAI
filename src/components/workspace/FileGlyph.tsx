import {
  File,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileJson,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  Presentation,
} from 'lucide-react';
import { getFileExtension, getFileTypeInfo } from '../../utils/fileTypes';

interface FileGlyphProps {
  name: string;
  isDir?: boolean;
  open?: boolean;
  className?: string;
}

export function FileGlyph({ name, isDir, open, className = 'h-3.5 w-3.5' }: FileGlyphProps) {
  if (isDir) {
    const FolderIcon = open ? FolderOpen : Folder;
    return <FolderIcon className={`${className} shrink-0 text-amber-300/80`} />;
  }

  const info = getFileTypeInfo(name);
  const extension = getFileExtension(name);

  switch (info.category) {
    case 'image':
      return <FileImage className={`${className} shrink-0 text-fuchsia-400`} />;
    case 'pdf':
      return <FileText className={`${className} shrink-0 text-rose-400`} />;
    case 'spreadsheet':
      return <FileSpreadsheet className={`${className} shrink-0 text-emerald-400`} />;
    case 'word':
      return <FileText className={`${className} shrink-0 text-sky-400`} />;
    case 'presentation':
      return <Presentation className={`${className} shrink-0 text-orange-400`} />;
    case 'legacy-office':
      return <FileText className={`${className} shrink-0 text-orange-300/80`} />;
    case 'audio':
      return <FileAudio className={`${className} shrink-0 text-violet-400`} />;
    case 'video':
      return <FileVideo className={`${className} shrink-0 text-pink-400`} />;
    case 'markdown':
      return <FileText className={`${className} shrink-0 text-slate-300`} />;
    case 'binary':
      return <FileArchive className={`${className} shrink-0 text-amber-400/80`} />;
    default:
      break;
  }

  if (extension === 'json' || extension === 'jsonc') {
    return <FileJson className={`${className} shrink-0 text-amber-300`} />;
  }
  if (extension === 'js' || extension === 'mjs' || extension === 'cjs' || extension === 'jsx') {
    return <FileCode2 className={`${className} shrink-0 text-yellow-400`} />;
  }
  if (extension === 'ts' || extension === 'tsx' || extension === 'mts' || extension === 'cts') {
    return <FileCode2 className={`${className} shrink-0 text-sky-400`} />;
  }
  if (extension === 'css' || extension === 'scss' || extension === 'less') {
    return <FileCode2 className={`${className} shrink-0 text-sky-300`} />;
  }
  if (extension === 'html' || extension === 'htm' || extension === 'vue' || extension === 'svelte' || extension === 'xml') {
    return <FileCode2 className={`${className} shrink-0 text-orange-400`} />;
  }
  if (extension === 'rs') {
    return <FileCode2 className={`${className} shrink-0 text-orange-300`} />;
  }
  if (extension === 'py') {
    return <FileCode2 className={`${className} shrink-0 text-blue-400`} />;
  }
  if (extension === 'txt' || extension === 'log') {
    return <FileText className={`${className} shrink-0 text-slate-400`} />;
  }
  return <File className={`${className} shrink-0 text-slate-400`} />;
}
