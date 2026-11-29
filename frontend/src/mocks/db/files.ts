/*
 * Uploaded file contents for the mock backend (the real backend uses object storage).
 * In the browser they live in IndexedDB so they survive a reload; in tests (and when IndexedDB
 * is unavailable) only in memory. Metadata lives in the mock db (`documents`).
 */

const memory = new Map<string, Blob>();
const DB_NAME = 'workhub.mock.files';
const STORE = 'files';
const persist = import.meta.env.MODE !== 'test' && typeof indexedDB !== 'undefined';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB unavailable'));
    };
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const idb = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(idb.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB request failed'));
    };
  });
}

export async function putFile(id: string, blob: Blob): Promise<void> {
  memory.set(id, blob);
  if (!persist) return;
  try {
    await run('readwrite', (s) => s.put(blob, id));
  } catch {
    /* keep in memory */
  }
}

export async function getFile(id: string): Promise<Blob | undefined> {
  const cached = memory.get(id);
  if (cached || !persist) return cached;
  try {
    return (
      (await run<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)) ??
      undefined
    );
  } catch {
    return undefined;
  }
}

export async function deleteFile(id: string): Promise<void> {
  memory.delete(id);
  if (!persist) return;
  try {
    await run('readwrite', (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}

/**
 * Sniff the real type from the first bytes so a renamed file (e.g. `.exe` → `.pdf`) is rejected.
 * Returns the detected MIME type, or null if it is not one we accept.
 */
export async function sniffMime(blob: Blob): Promise<string | null> {
  const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (starts(0x52, 0x49, 0x46, 0x46)) return 'image/webp';
  // docx / xlsx are zip containers.
  if (starts(0x50, 0x4b, 0x03, 0x04)) return 'application/zip';
  return null;
}
