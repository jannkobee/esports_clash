/**
 * Identical reads that overlap share one network request.
 *
 * Each caller keeps its own abort signal. The shared request is aborted only when every caller has
 * left, and only after the current task ends. React mounts effects twice in development, aborting
 * the first fetch; the second mount joins it before that task ends, so nothing is cancelled. Two
 * screens asking for the same path at the same time also make one request. Nothing is cached: a
 * read that starts after the shared request settled goes to the network again.
 */
interface Shared {promise: Promise<unknown>; controller: AbortController; users: number; handedOut: boolean; abortTimer?: ReturnType<typeof setTimeout>}
const inFlight = new Map<string, Shared>();

const abortError = (signal: AbortSignal) => signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');

export function shareInFlight<T>(key: string, signal: AbortSignal | null | undefined, start: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (signal?.aborted) return Promise.reject(abortError(signal));
  let shared = inFlight.get(key);
  if (!shared) {
    const controller = new AbortController();
    const entry: Shared = {controller, users: 0, handedOut: false, promise: Promise.resolve()};
    entry.promise = start(controller.signal).finally(() => { if (inFlight.get(key) === entry) inFlight.delete(key); });
    entry.promise.catch(() => {}); // a request every caller left is not an unhandled rejection
    inFlight.set(key, entry);
    shared = entry;
  }
  const current = shared;
  current.users++;
  clearTimeout(current.abortTimer);
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const leave = () => {
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      if (--current.users > 0) return;
      current.abortTimer = setTimeout(() => {
        if (current.users > 0) return;
        if (inFlight.get(key) === current) inFlight.delete(key);
        current.controller.abort();
      }, 0);
    };
    const onAbort = () => { if (settled) return; leave(); reject(abortError(signal!)); };
    signal?.addEventListener('abort', onAbort, {once: true});
    current.promise.then(data => {
      if (settled) return;
      settled = true; signal?.removeEventListener('abort', onAbort); current.users--;
      // Every caller gets its own object, so one screen cannot change what another reads.
      resolve((current.handedOut ? structuredClone(data) : data) as T);
      current.handedOut = true;
    }, problem => {
      if (settled) return;
      settled = true; signal?.removeEventListener('abort', onAbort); current.users--;
      reject(problem);
    });
  });
}
