// This is a convenience for a trusted browser profile, not isolation from
// same-origin scripts. Keep credentials separate from exportable draft data.
const deviceLogin = (() => {
  const slot = 'Crucifixion-Fxl/Archive';
  let db;
  async function store(mode, run) {
    if (!db) {
      const open = indexedDB.open('archive-studio-login', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('login');
      db = await request(open);
    }
    const tx = db.transaction('login', mode);
    const op = run(tx.objectStore('login'));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  const forget = () => store('readwrite', s => s.delete(slot));
  async function save(token) {
    const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(token));
    await store('readwrite', s => s.put({key,iv,data},slot));
  }
  async function load() {
    const record = await store('readonly', s => s.get(slot));
    if (!record) return '';
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},record.key,record.data);
    return new TextDecoder().decode(bytes);
  }
  return {save,load,forget};
})();
