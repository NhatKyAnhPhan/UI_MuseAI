import { useEffect, useState } from 'react';
import { agentBridge } from '../services/agentBridge';

export interface FileBytesState {
  loading: boolean;
  bytes: Uint8Array | null;
  error: string | null;
}

export function useFileBytes(workspace: string, filePath: string): FileBytesState {
  const [state, setState] = useState<FileBytesState>({ loading: true, bytes: null, error: null });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, bytes: null, error: null });
    agentBridge
      .readWorkspaceFile(workspace, filePath)
      .then((bytes) => {
        if (!cancelled) setState({ loading: false, bytes, error: null });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            loading: false,
            bytes: null,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [workspace, filePath]);

  return state;
}

export function useBlobUrl(bytes: Uint8Array | null, mime: string): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!bytes) {
      setUrl(null);
      return;
    }
    const blob = new Blob([toArrayBuffer(bytes)], { type: mime });
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [bytes, mime]);

  return url;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
