// Embedded JSON document store for the prototype.
// Collections mirror the relational model in prisma/schema.prisma (the PostgreSQL target).
// Writes are debounced and atomic (write temp file, then rename).
import fs from 'node:fs';
import path from 'node:path';
import { rid, log } from './util.js';

export function createDB(file) {
  let data = {};
  let timer = null;
  if (fs.existsSync(file)) {
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { log.error('DB file unreadable, starting empty', e.message); }
  }
  const flush = () => {
    timer = null;
    const tmp = file + '.tmp';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, file);
  };
  const save = () => { if (!timer) timer = setTimeout(flush, 250); };
  const col = (name) => (data[name] ||= []);

  const db = {
    get raw() { return data; },
    isEmpty: () => Object.keys(data).length === 0,
    all: (c) => col(c),
    find: (c, pred) => col(c).filter(pred),
    findOne: (c, pred) => col(c).find(pred),
    get: (c, id) => col(c).find((r) => r.id === id),
    insert(c, obj) {
      const now = new Date().toISOString();
      const rec = { id: obj.id || rid(c.slice(0, 3).toUpperCase() + '_', 10), createdAt: now, updatedAt: now, ...obj };
      col(c).push(rec);
      save();
      return rec;
    },
    update(c, id, patch) {
      const r = db.get(c, id);
      if (!r) return null;
      Object.assign(r, patch, { updatedAt: new Date().toISOString() });
      save();
      return r;
    },
    remove(c, id) {
      const list = col(c);
      const i = list.findIndex((r) => r.id === id);
      if (i < 0) return false;
      list.splice(i, 1);
      save();
      return true;
    },
    setDoc(key, value) { data['_' + key] = value; save(); },
    getDoc(key) { return data['_' + key]; },
    flush,
    reset() { data = {}; save(); },
  };
  process.on('exit', () => { if (timer) { clearTimeout(timer); flush(); } });
  return db;
}
