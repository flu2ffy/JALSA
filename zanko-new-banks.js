import { deenQuestions } from "./zanko-islam-questions.js";
import { revisedEasyDeen } from "./zanko-deen-review.js";
import { fortniteQuestions } from "./zanko-fortnite-questions.js";
import { mapQuestions } from "./zanko-map-questions.js";

const installs = new WeakMap();
const normalize = text => (text || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const banks = [
  { key:"guess-map", aliases:new Set(["guessthemap","guessmap","guessthecountry","خمنالخريطه","خمنالخريطة","خمنالدولة","تخمينالخريطة"]),
    nameEn:"Guess the Map", nameAr:"خمّن الخريطة", groupEn:"Geography", groupAr:"الجغرافيا", icon:"🌍", questions:mapQuestions },
  { key:"fortnite", aliases:new Set(["fortnite","فورتنايت","فورتنيت"]),
    nameEn:"Fortnite", nameAr:"فورتنايت", groupEn:"Games", groupAr:"ألعاب", icon:"🎮", questions:fortniteQuestions, revision:2 }
];

export async function installNewZankoContent(env) {
  if (env.WHITE_LIE_PREVIEW !== "1") return;
  const db = env.DB;
  if (!installs.has(db)) installs.set(db, install(db).catch(error => { installs.delete(db); throw error; }));
  await installs.get(db);
}

async function install(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS jalsa_preview_updates (id TEXT PRIMARY KEY)").run();
  const state = await db.prepare("SELECT id FROM jalsa_preview_updates WHERE id LIKE 'zanko-content-%'").all();
  const installed = new Set(state.results.map(item => item.id));
  for (const bank of banks) {
    const marker = `zanko-content-${bank.key}-${bank.revision || 1}`;
    if (installed.has(marker)) continue;
    await installBank(db, bank, marker);
  }
  const marker = "zanko-content-deen-review-1";
  if (!installed.has(marker)) await installDeenReview(db, marker);
}

async function installBank(db, bank, marker) {
  const categories = await db.prepare("SELECT id,name_en,name_ar,group_en,group_ar FROM game_categories").all();
  const matches = categories.results.filter(category =>
    [category.id,category.name_en,category.name_ar].some(value => bank.aliases.has(normalize(value))));
  const existing = matches.find(category => normalize(category.name_en) === normalize(bank.nameEn)) || matches[0];
  const group = categories.results.find(category => normalize(category.group_en) === normalize(bank.groupEn));
  const id = existing?.id || bank.key;
  const now = new Date().toISOString();
  const statements = [];
  if (!existing) statements.push(db.prepare(`
    INSERT OR IGNORE INTO game_categories
      (id,name_en,name_ar,icon,group_en,group_ar,sort_order,created_at,updated_at)
      VALUES (?,?,?,?,?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM game_categories),?,?)
  `).bind(id,bank.nameEn,bank.nameAr,bank.icon,group?.group_en || bank.groupEn,group?.group_ar || bank.groupAr,now,now));
  if (bank.key === "fortnite") statements.push(db.prepare(`
    DELETE FROM game_questions
    WHERE game_type='zanko' AND category_id=? AND id GLOB 'zanko-fortnite-[0-9]*'
      AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
  `).bind(id,marker));
  statements.push(db.prepare(`
    INSERT OR IGNORE INTO game_questions
      (id,game_type,category_id,difficulty,question_en,question_ar,answer_en,answer_ar,media_type,media_url,answer_media_type,created_at,updated_at)
    SELECT ? || (item.key + 1),'zanko',?,item.value ->> 0,item.value ->> 1,item.value ->> 2,item.value ->> 3,item.value ->> 4,
           CASE WHEN item.value ->> 5 IS NULL THEN 'none' ELSE 'image' END,item.value ->> 5,'none',?,?
      FROM json_each(?) AS item
     WHERE NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
  `).bind(`zanko-${bank.key}-`,id,now,now,JSON.stringify(bank.questions),marker));
  statements.push(db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker));
  await db.batch(statements);
}

async function installDeenReview(db, marker) {
  const installed = await db.prepare("SELECT id FROM jalsa_preview_updates WHERE id='islam-questions-v2-deen'").first();
  if (!installed) return;
  const edits = Object.entries(revisedEasyDeen).map(([number,[en,ar]]) => {
    const [,oldEn,oldAr] = deenQuestions[Number(number)-1];
    return ["islam-v2-deen-"+number,oldEn,oldAr,en,ar];
  });
  await db.batch([
    db.prepare(`
      UPDATE game_questions AS q SET question_en=edit.value ->> 3,question_ar=edit.value ->> 4,updated_at=?
      FROM json_each(?) AS edit
      WHERE q.id=edit.value ->> 0 AND q.question_en=edit.value ->> 1 AND q.question_ar=edit.value ->> 2
    `).bind(new Date().toISOString(),JSON.stringify(edits)),
    db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker)
  ]);
}
