import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectBridge, ProjectFile, UserError } from '../bridge/types';
import { normalizeUserError } from '../bridge/types';

export type AutosaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface AutosaveStatus {
  state: AutosaveState;
  savedAt: Date | null;
  error: UserError | null;
}

export interface AutosaveController {
  status: AutosaveStatus;
  retry: () => void;
}

/**
 * Persists every project revision immediately. Writes are serialized so an
 * older revision can never overwrite a newer one; rapid edits coalesce to the
 * newest project. A save failure leaves the work open in memory and offers a
 * friendly retry button.
 */
export function useAutosave(
  bridge: ProjectBridge,
  project: ProjectFile | null,
): AutosaveController {
  const [status, setStatus] = useState<AutosaveStatus>({
    state: 'idle',
    savedAt: null,
    error: null,
  });
  const [retryToken, setRetryToken] = useState(0);

  const queueRef = useRef<ProjectFile[]>([]);
  const runningRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    queueRef.current = [project];

    const pump = async () => {
      if (runningRef.current) return;
      runningRef.current = true;
      try {
        while (queueRef.current.length > 0) {
          const target = queueRef.current.shift() as ProjectFile;
          if (mountedRef.current) {
            setStatus((current) => ({
              ...current,
              state: 'saving',
              error: null,
            }));
          }
          try {
            await bridge.saveProject(target);
            if (mountedRef.current) {
              setStatus({ state: 'saved', savedAt: new Date(), error: null });
            }
          } catch (error) {
            queueRef.current = [];
            if (mountedRef.current) {
              setStatus({
                state: 'error',
                savedAt: null,
                error: normalizeUserError(error),
              });
            }
            break;
          }
        }
      } finally {
        runningRef.current = false;
      }
    };

    void pump();
  }, [bridge, project, retryToken]);

  const retry = useCallback(() => {
    setRetryToken((value) => value + 1);
  }, []);

  return { status, retry };
}
