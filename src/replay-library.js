import { decodeReplay, RULESET } from './duel.js';
import { readSetting, writeSetting } from './storage.js';

const BEST = 'qp-duel-best';
const LAST = 'qp-last-duel';
const capacity = 12;
export const scoreKey = (code, court, kind = 'duel') =>
  [RULESET, code, court].join('/') + (kind === 'duel' ? '' : '/' + kind);

export function loadBests(raw) {
  if (!raw || raw.length > 2400) return [];
  try {
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length > 20) return [];
    return rows.filter(
      (r) =>
        Array.isArray(r) &&
        r.length === 2 &&
        typeof r[0] === 'string' &&
        /^1\/[A-Z0-9][A-Z0-9-]{0,15}\/(wide|tall)(\/(rush|precision|survival))?$/.test(r[0]) &&
        Number.isSafeInteger(r[1]) &&
        r[1] >= 0
    );
  } catch {
    return [];
  }
}

// Keep the small legacy records available synchronously. Larger personal best
// recordings use a separate bounded store and cannot evict a campaign save.
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('qp-recordings', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('best', { keyPath: 'id' });
    request.onerror = request.onblocked = () => reject(Error('Replay storage unavailable'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
const keyOf = (tape) => scoreKey(tape.code, tape.court, tape.kind);

export function retainRecord(rows, tape, played = Date.now()) {
  const id = keyOf(tape);
  if (rows.some((row) => row.id === id && row.tape.score > tape.score)) return rows;
  return [{ id, tape, played }, ...rows.filter((row) => row.id !== id)].slice(0, capacity);
}

function transaction(db, record) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('best', record ? 'readwrite' : 'readonly');
    const storage = tx.objectStore('best');
    const all = storage.getAll();
    let rows = [];
    tx.oncomplete = () => resolve(rows);
    tx.onabort = () => reject(Error('Could not access recordings'));
    all.onsuccess = () => {
      const original = all.result;
      for (const row of original) {
        const tape = decodeReplay(row.data);
        if (tape && row.id === keyOf(tape) && Number.isFinite(row.played))
          rows.push({ id: row.id, tape, played: row.played });
      }
      rows.sort((a, b) => b.played - a.played);
      if (record) {
        const next = retainRecord(rows, record);
        if (next !== rows) {
          const { id, tape, played } = next[0];
          storage.put({ id, played, data: JSON.stringify(tape) });
          for (const row of original) if (!next.some((n) => n.id === row.id)) storage.delete(row.id);
          rows = next;
        }
      }
    };
  });
}

export class ReplayLibrary {
  constructor(refresh) {
    this.last = decodeReplay(readSetting(LAST));
    this.bests = new Map(loadBests(readSetting(BEST)));
    this.rows = [];
    this.refresh = refresh;
    this.db = openDatabase().catch(() => null);
    this.ready = this.update(null);
  }
  async update(tape) {
    const db = await this.db;
    try {
      if (!db) throw Error('Storage unavailable');
      this.rows = await transaction(db, tape);
    } catch {
      if (tape) this.rows = retainRecord(this.rows, tape);
      this.temporary = true;
    }
    this.refresh?.();
  }
  async clear() {
    await this.ready;
    const db = await this.db;
    let removed = true;
    if (db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction('best', 'readwrite');
          tx.oncomplete = resolve;
          tx.onabort = reject;
          tx.objectStore('best').clear();
        });
      } catch {
        removed = false;
      }
    }
    this.rows = [];
    this.last = null;
    this.refresh?.();
    return writeSetting(LAST, '') && removed && Boolean(db);
  }
  save(tape) {
    this.last = tape;
    const id = keyOf(tape);
    for (const [k, v] of loadBests(readSetting(BEST))) this.bests.set(k, Math.max(v, this.bests.get(k) ?? 0));
    const previous = this.bests.get(id) ?? -1;
    this.bests.delete(id);
    this.bests.set(id, Math.max(previous, tape.score));
    while (this.bests.size > 20) this.bests.delete(this.bests.keys().next().value);
    const saved = writeSetting(BEST, JSON.stringify([...this.bests]));
    const recorded = writeSetting(LAST, JSON.stringify(tape));
    if (tape.score >= previous) this.ready = this.update(tape);
    return { persisted: saved && recorded, improved: tape.score > previous };
  }
}
