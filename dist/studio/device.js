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
  let activeIV;
  async function forgetActive() {
    const record=await read();
    if(record && String(record.iv)!==activeIV)return;
    await forget();
  }
  const read = () => store('readonly', s => s.get(slot));
  const bytes = text => new TextEncoder().encode(text);
  async function derive(password,salt) {
    const base=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function save(token,password) {
    const salt=password && crypto.getRandomValues(new Uint8Array(16));
    const key=salt ? await derive(password,salt)
      : await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes(token));
    await store('readwrite', s => s.put(salt ? {salt,iv,data} : {key,iv,data},slot));
    activeIV=String(iv);
  }
  async function load(password,record) {
    record ??= await read();
    if (!record) return '';
    const key=record.salt ? await derive(password,record.salt) : record.key;
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},key,record.data);
    activeIV=String(record.iv);
    return new TextDecoder().decode(plain);
  }
  return {save,load,forget,forgetActive,read};
})();
