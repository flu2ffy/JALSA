const games = new Set(["imposter", "insight", "mafia"]);
const initialized = new WeakMap();

function ensureCodes(db) {
  if (!initialized.has(db)) {
    initialized.set(db, db.prepare(`CREATE TABLE IF NOT EXISTS party_join_codes (
      code TEXT PRIMARY KEY, game TEXT NOT NULL, room_id TEXT NOT NULL, invite_key TEXT NOT NULL, expires_at TEXT NOT NULL
    )`).run().catch(error => { initialized.delete(db); throw error; }));
  }
  return initialized.get(db);
}

export async function createPartyCode(db, game, roomId, key, expiry) {
  if (!games.has(game)) throw new Error("Unknown party game.");
  await ensureCodes(db);
  const now = new Date().toISOString();
  await db.prepare("DELETE FROM party_join_codes WHERE expires_at<=?").bind(now).run();
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = crypto.randomUUID().slice(0, 8).toUpperCase();
    const result = await db.prepare("INSERT OR IGNORE INTO party_join_codes VALUES (?, ?, ?, ?, ?)")
      .bind(code, game, roomId, key, expiry).run();
    if (result.meta.changes) return code;
  }
  throw new Error("Could not create a join code.");
}

export async function lookupPartyCode(db, game, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!games.has(game) || !/^[A-F0-9]{8}$/.test(code)) return null;
  await ensureCodes(db);
  return db.prepare("SELECT room_id AS roomId, invite_key AS key FROM party_join_codes WHERE code=? AND game=? AND expires_at>?")
    .bind(code, game, new Date().toISOString()).first();
}

export function isPartyCodeGame(game) {
  return games.has(game);
}
