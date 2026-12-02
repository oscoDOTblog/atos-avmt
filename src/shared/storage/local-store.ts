// Local persistence adapter (docs/ARCHITECTURE.md §4.1).
// Database `avmt-local`. M0 schema version 1 holds only `profile` and
// `settings`; later milestones add stores through versioned migrations in
// `upgrade()` rather than by redefining version 1.

export const DB_NAME = 'avmt-local';
export const DB_VERSION = 1;
export const STORE_NAMES = ['profile', 'settings'] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export interface LocalStore {
  /** False when running on the in-memory fallback: nothing survives reload. */
  readonly persistent: boolean;
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  put<T>(store: StoreName, key: string, value: T): Promise<void>;
  close(): void;
}

function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    for (const name of STORE_NAMES) db.createObjectStore(name);
  }
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openIndexedDbStore(
  factory: IDBFactory = indexedDB,
): Promise<LocalStore> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) =>
      upgrade(request.result, event.oldVersion);
    request.onblocked = () => reject(new Error('IndexedDB upgrade blocked'));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      resolve({
        persistent: true,
        get: <T>(store: StoreName, key: string) =>
          promisify<T | undefined>(
            db.transaction(store, 'readonly').objectStore(store).get(key),
          ),
        put: <T>(store: StoreName, key: string, value: T) =>
          new Promise<void>((done, fail) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).put(value, key);
            tx.oncomplete = () => done();
            tx.onerror = () => fail(tx.error);
            tx.onabort = () => fail(tx.error ?? new Error('Transaction aborted'));
          }),
        close: () => db.close(),
      });
    };
  });
}

export function createMemoryStore(): LocalStore {
  const data = new Map<string, unknown>();
  return {
    persistent: false,
    get: async <T>(store: StoreName, key: string) =>
      structuredClone(data.get(`${store}/${key}`)) as T | undefined,
    put: async <T>(store: StoreName, key: string, value: T) => {
      data.set(`${store}/${key}`, structuredClone(value));
    },
    close: () => data.clear(),
  };
}

/** IndexedDB when available; otherwise an explicit temporary session. */
export async function openLocalStore(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<LocalStore> {
  if (factory) {
    try {
      return await openIndexedDbStore(factory);
    } catch (error) {
      console.warn('[AVMT] IndexedDB unavailable; using temporary storage', error);
    }
  }
  return createMemoryStore();
}
