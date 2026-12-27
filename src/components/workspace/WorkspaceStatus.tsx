import { AlertTriangle, Loader2 } from 'lucide-react';

export function WorkspaceLoading({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[12px] text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
      <span>{label}</span>
    </div>
  );
}

export function WorkspaceError({ message }: { message: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center text-[12px] text-rose-300">
      <AlertTriangle className="h-5 w-5 text-rose-400" />
      <span className="max-w-md break-words">{message}</span>
    </div>
  );
}
