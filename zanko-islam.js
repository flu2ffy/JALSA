import { deenQuestions, juzAmmaQuestions } from "./zanko-islam-questions.js";

const installations = new WeakMap();
const banks = [
  { key: "deen", aliases: new Set(["deen", "dein", "din", "thedeen", "دين", "الدين"]), questions: deenQuestions },
  { key: "juz-amma", aliases: new Set(["juzamma", "juz30", "juzamma30", "جزءعم", "جزءعم30", "الجزءالثلاثون"]), questions: juzAmmaQuestions }
];

const normalize = value => (value || "").normalize("NFKD").toLowerCase().replace(/[\p{M}\s\p{P}ـ]/gu, "");

export async function installIslamQuestions(env) {
  if (env.WHITE_LIE_PREVIEW !== "1") return;
  const db = env.DB;
  let pending = installations.get(db);
  if (!pending) {
    pending = install(db).then(complete => {
      if (!complete) installations.delete(db);
    }).catch(error => {
      installations.delete(db);
      throw error;
    });
    installations.set(db, pending);
  }
  await pending;
}

async function install(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS jalsa_preview_updates (id TEXT PRIMARY KEY)").run();
  const [categories, markers] = await Promise.all([
    db.prepare("SELECT id, name_en, name_ar, group_en, group_ar FROM game_categories").all(),
    db.prepare("SELECT id FROM jalsa_preview_updates WHERE id LIKE 'islam-questions-v2-%'").all()
  ]);
  const applied = new Set(markers.results.map(row => row.id));
  let installed = 0;
  for (const bank of banks) {
    const marker = "islam-questions-v2-" + bank.key;
    if (applied.has(marker)) { installed++; continue; }
    const matches = categories.results.filter(category =>
      (normalize(category.group_en) === "islam" || ["اسلام", "الاسلام"].includes((category.group_ar || "").replace(/[إأآ]/g, "ا").replace(/[\p{M}\s]/gu, ""))) &&
      [category.id, category.name_en, category.name_ar].some(name => bank.aliases.has(normalize(name))));
    if (matches.length > 1) continue;
    const categoryId = matches[0]?.id || bank.key;
    const now = new Date().toISOString();
    // Each statement stays below D1's 100 bind parameters. The marker and all
    // inserts commit together so a reload cannot restore editor deletions.
    const insert = [];
    if (!matches.length) {
      const [nameEn,nameAr] = bank.key === "deen" ? ["Dein","الدين"] : ["Juz’ ‘Amma","جزء عمّ"];
      insert.push(db.prepare(`
        INSERT OR IGNORE INTO game_categories (id,name_en,name_ar,icon,group_en,group_ar,sort_order,created_at,updated_at)
        VALUES (?,?,?,'📖','Islam','الإسلام',(SELECT COALESCE(MAX(sort_order),-1)+1 FROM game_categories),?,?)
      `).bind(categoryId,nameEn,nameAr,now,now));
    }
    for (let offset = 0; offset < bank.questions.length; offset += 12) {
      const slice = bank.questions.slice(offset, offset + 12);
      const tuples = slice.map(() => "(?,?,?,?,?,?,?)").join(",");
      const values = slice.flatMap(([difficulty, questionEn, questionAr, answerEn, answerAr], index) =>
        [`islam-v2-${bank.key}-${offset + index + 1}`, categoryId, difficulty, questionEn, questionAr, answerEn, answerAr]);
      insert.push(db.prepare(`
        WITH incoming(id, category_id, difficulty, question_en, question_ar, answer_en, answer_ar) AS (VALUES ${tuples})
        INSERT OR IGNORE INTO game_questions
          (id, game_type, category_id, difficulty, question_en, question_ar, answer_en, answer_ar, media_type, answer_media_type, created_at, updated_at)
        SELECT id, 'zanko', category_id, difficulty, question_en, question_ar, answer_en, answer_ar, 'none', 'none', ?, ?
        FROM incoming
        WHERE NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id = ?)
      `).bind(...values, now, now, marker));
    }
    await db.batch([...insert, db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker)]);
    installed++;
  }
  return installed === banks.length;
}
