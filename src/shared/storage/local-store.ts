// Local persistence adapter (docs/ARCHITECTURE.md §4.1).
// Database `avmt-local`. Each schema version only ever adds stores through the
// migration ladder in `upgrade()`; existing data is never dropped, except by a
// reset the user confirms (`clear`).
//   v1 (M0): profile, settings
//   v2 (M1): onboarding
//   v3 (M3): lessonProgress
//   v4 (M4): sessions (ADR 0032)

export const DB_NAME = 'avmt-local';
export const DB_VERSION = 4;
export const STORE_NAMES = ['profile', 'settings', 'onboarding', 'lessonProgress', 'sessions'] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export interface StoreWrite {
  store: StoreName;
  key: string;
  value: unknown;
}

export interface LocalStore {
  /** False when running on the in-memory fallback: nothing survives reload. */
  readonly persistent: boolean;
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  /** Every record of a store, in key order. */
  getAll(store: StoreName): Promise<unknown[]>;
  put<T>(store: StoreName, key: string, value: T): Promise<void>;
  /**
   * Writes every record in one transaction: all succeed or none do. The stores
   * in `replace` are emptied first, in the same transaction.
   */
  putMany(writes: readonly StoreWrite[], replace?: readonly StoreName[]): Promise<void>;
  /** Deletes every record of the given stores in one transaction. */
  clear(stores: readonly StoreName[]): Promise<void>;
  close(): void;
}

function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore('profile');
    db.createObjectStore('settings');
  }
  if (oldVersion < 2) {
    db.createObjectStore('onboarding');
  }
  if (oldVersion < 3) {
    db.createObjectStore('lessonProgress');
  }
  if (oldVersion < 4) {
    db.createObjectStore('sessions');
  }
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function commit(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((done, fail) => {
    tx.oncomplete = () => done();
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error ?? new Error('Transaction aborted'));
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
      // Another tab upgrading the schema: release our connection so it can.
      db.onversionchange = () => db.close();
      const putMany = (writes: readonly StoreWrite[], replace: readonly StoreName[] = []) => {
        const names = [...new Set([...replace, ...writes.map((w) => w.store)])];
        if (names.length === 0) return Promise.resolve();
        const tx = db.transaction(names, 'readwrite');
        const done = commit(tx);
        try {
          for (const store of replace) tx.objectStore(store).clear();
          for (const { store, key, value } of writes) {
            tx.objectStore(store).put(value, key);
          }
        } catch (error) {
          // put() throws synchronously (e.g. uncloneable value): abort so the
          // writes already queued in this transaction are discarded too.
          done.catch(() => undefined);
          tx.abort();
          return Promise.reject(error);
        }
        return done;
      };
      resolve({
        persistent: true,
        get: <T>(store: StoreName, key: string) =>
          promisify<T | undefined>(
            db.transaction(store, 'readonly').objectStore(store).get(key),
          ),
        getAll: (store) => promisify<unknown[]>(db.transaction(store, 'readonly').objectStore(store).getAll()),
        put: (store, key, value) => putMany([{ store, key, value }]),
        putMany,
        clear: (stores) => {
          const tx = db.transaction([...stores], 'readwrite');
          for (const store of stores) tx.objectStore(store).clear();
          return commit(tx);
        },
        close: () => db.close(),
      });
    };
  });
}

export function createMemoryStore(): LocalStore {
  const data = new Map<string, unknown>();
  const empty = (stores: readonly StoreName[]) => {
    for (const key of [...data.keys()]) if (stores.some((store) => key.startsWith(`${store}/`))) data.delete(key);
  };
  const putMany = async (writes: readonly StoreWrite[], replace: readonly StoreName[] = []) => {
    // structuredClone every value first so a failure leaves nothing written.
    const cloned = writes.map((w) => [`${w.store}/${w.key}`, structuredClone(w.value)] as const);
    empty(replace);
    for (const [key, value] of cloned) data.set(key, value);
  };
  return {
    persistent: false,
    get: async <T>(store: StoreName, key: string) =>
      structuredClone(data.get(`${store}/${key}`)) as T | undefined,
    getAll: async (store) => [...data].filter(([key]) => key.startsWith(`${store}/`)).map(([, value]) => structuredClone(value)),
    put: (store, key, value) => putMany([{ store, key, value }]),
    putMany,
    clear: async (stores) => empty(stores),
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
