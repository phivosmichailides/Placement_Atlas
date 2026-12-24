/* Loaded spreadsheets are kept in IndexedDB, not localStorage, so a large file cannot use up the space the pharmacy app needs. */
const open = () => new Promise((resolve, reject) => {
  const r = indexedDB.open('atlas-pathways', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('imports', { keyPath: 'id' });
  r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
});
const run = async (mode, work) => {
  const db = await open();
  try { return await new Promise((resolve, reject) => { const tx = db.transaction('imports', mode), q = work(tx.objectStore('imports')); tx.oncomplete = () => resolve(q.result); tx.onerror = tx.onabort = () => reject(tx.error); }); }
  finally { db.close(); }
};
export const saveImport = record => run('readwrite', s => s.put(record));
export const allImports = () => run('readonly', s => s.getAll());
export const clearImports = () => run('readwrite', s => s.clear());
export const deleteImport = id => run('readwrite', s => s.delete(id));
