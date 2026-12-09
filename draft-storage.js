const draftKey = 'taller-calendario:draft:v1';
const assetStore = 'images';
let database;

export function readDraft() {
  const stored = localStorage.getItem(draftKey);
  return stored ? JSON.parse(stored) : null;
}

export function writeDraft(draft) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
}

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('taller-calendario', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(assetStore);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function useImageStore(mode, run) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(assetStore, mode);
    const request = run(transaction.objectStore(assetStore));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? request.error);
  });
}

export function readImage(key) {
  return useImageStore('readonly', images => images.get(key));
}

export function writeImage(key, image) {
  return useImageStore('readwrite', images => image ? images.put(image, key) : images.delete(key));
}
