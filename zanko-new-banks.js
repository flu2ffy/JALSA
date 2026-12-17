import { macroZoomQuestions } from "./zanko-macro-zoom.js";
import { animalQuestions } from "./zanko-animal-questions.js";
import { photoCarQuestions } from "./zanko-photo-cars.js";
import { fashionBrandQuestions } from "./zanko-fashion-brands.js";
import { emojiQuestions, eyeQuestions, retiredEyeQuestionNumbers, soundQuestions, disneyQuestions } from "./zanko-party-question-data.js";
import { deenVerseEdits } from "./zanko-deen-verses.js";
import { deenQuestions } from "./zanko-islam-questions.js";
import { revisedEasyDeen } from "./zanko-deen-review.js";
import { fortniteQuestions } from "./zanko-fortnite-questions.js";
import { mapQuestions } from "./zanko-map-questions.js";
import { prophetStories, guessFlags, fixWrong } from "./zanko-new-question-data.js";

const installs = new WeakMap();
const normalize = text => (text || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const banks = [
  { key:"zoom", aliases:new Set(["zoom","زوم","لقطةمقربة"]),
    nameEn:"Zoom", nameAr:"لقطة مقرّبة", groupEn:"Other", groupAr:"أخرى", icon:"🔍", image:"/zanko-photo/zoom-art-cover.webp", previousImage:"/zanko-photo/zoom-cover.webp", questions:macroZoomQuestions, revision:3, replaceSeeded:true },
  { key:"animals", aliases:new Set(["animals","الحيوانات","حيوانات"]),
    nameEn:"Animals", nameAr:"الحيوانات", groupEn:"Science", groupAr:"العلوم", icon:"🐾", questions:animalQuestions },
  { key:"cars", aliases:new Set(["cars","السيارات","سيارات"]),
    nameEn:"Cars", nameAr:"السيارات", groupEn:"Other", groupAr:"أخرى", icon:"🚗", image:"/zanko-photo/cars-art-cover.webp", previousImage:"/zanko-photo/cars-cover.webp", questions:photoCarQuestions, revision:2, replaceSeeded:true },
  { key:"brands", aliases:new Set(["brands","brand","العلاماتالتجارية","علاماتتجارية"]),
    nameEn:"Brands", nameAr:"العلامات التجارية", groupEn:"Other", groupAr:"أخرى", icon:"🏷️", image:"/zanko-photo/brands-art-cover.webp", previousImage:"/zanko-photo/brands-cover.webp", questions:fashionBrandQuestions, revision:3, replaceSeeded:true },
  { key:"guess-map", aliases:new Set(["guessthemap","guessmap","guessthecountry","خمنالخريطه","خمنالخريطة","خمنالدولة","تخمينالخريطة"]),
    nameEn:"Guess the Map", nameAr:"خمّن الخريطة", groupEn:"Geography", groupAr:"الجغرافيا", icon:"🌍", questions:mapQuestions },
  { key:"fortnite", aliases:new Set(["fortnite","فورتنايت","فورتنيت"]),
    nameEn:"Fortnite", nameAr:"فورتنايت", groupEn:"Games", groupAr:"ألعاب", icon:"🎮", questions:fortniteQuestions, revision:4, replaceSeeded:true },
  { key:"prophet-stories", aliases:new Set(["storiesoftheprophets","قصصالانبياء"]),
    nameEn:"Stories of the Prophets", nameAr:"قصص الأنبياء", groupEn:"Islam", groupAr:"الإسلام", icon:"📖", image:"/category-stories-of-the-prophets.jpg", questions:prophetStories, revision:2, replaceSeeded:true },
  { key:"guess-the-flag", aliases:new Set(["guesstheflag","guessflag","خمنالعلم"]),
    nameEn:"Guess the Flag", nameAr:"خمّن العلم", groupEn:"World", groupAr:"العالم", icon:"🏳️", image:"/category-guess-the-flag.jpg", questions:guessFlags, revision:2, replaceSeeded:true },
  { key:"fix-the-wrong", aliases:new Set(["fixthewrong","fixtheerror","صححالخطا"]),
    nameEn:"Fix the Wrong", nameAr:"صحّح الخطأ", groupEn:"Other", groupAr:"أخرى", icon:"✏️", image:"/category-fix-the-wrong.jpg", questions:fixWrong, revision:3, replaceSeeded:true },
  { key:"emojis", aliases:new Set(["emojis","emoji","الرموزالتعبيرية"]),
    nameEn:"Emojis", nameAr:"الرموز التعبيرية", groupEn:"Other", groupAr:"أخرى", icon:"🧩", image:"/category-emojis.jpg", questions:emojiQuestions, revision:3, replaceSeeded:true },
  { key:"who-am-i", aliases:new Set(["whoami","منانا"]),
    nameEn:"Who Am I?", nameAr:"من أنا؟", groupEn:"Other", groupAr:"أخرى", icon:"👁️", image:"/category-who-am-i.jpg", questions:eyeQuestions, revision:6, retiredNumbers:retiredEyeQuestionNumbers },
  { key:"familiar-sound", aliases:new Set(["familiarsound","صوتمالوف"]),
    nameEn:"Familiar Sound", nameAr:"صوت مألوف", groupEn:"Other", groupAr:"أخرى", icon:"🎧", image:"/category-familiar-sound.jpg", questions:soundQuestions, revision:6, replaceSeeded:true },
  { key:"disney-expansion", categoryId:"disney", aliases:new Set(["disney","ديزني"]),
    nameEn:"Disney", nameAr:"ديزني", groupEn:"Movies", groupAr:"أفلام", icon:"🏰", questions:disneyQuestions, revision:2, replaceSeeded:true }

];

const weakLegacyDisney = [
  "What is the name of Mickey Mouse’s dog?",
  "Which princess has a glass slipper?",
  "What is the name of the snowman in Frozen?",
  "In The Lion King, what is Simba’s father called?",
  "Which Disney film features the song “A Whole New World”?",
  "What is the name of Elsa's sister?",
  "Which Disney movie features a talking snowman?",
  "What kind of animal is Simba?",
  "Which Disney character has very long magical hair?",
  "What is the name of Woody's space-ranger friend?",
  "Which movie features the song Let It Go?",
  "What type of animal is Dumbo?",
  "Who is Mickey Mouse's girlfriend?",
  "What is the name of the princess who kisses a frog?",
  "Which Disney movie features a magical family in Colombia?",
  "What is the name of the cowboy in Toy Story?",
  "Who is the villain in The Little Mermaid?",
  "Which princess has a pet tiger named Rajah?",
  "What is the name of the snow queen in Frozen?",
  "Which Disney movie features a wooden puppet?",
  "What is the name of the fish who forgets things in Finding Nemo?",
  "What is the name of Peter Pan's fairy friend?",
  "Which Disney princess lives with seven dwarfs?",
  "What is the name of the monster in Monsters, Inc. who is blue?",
  "Which movie features a family of superheroes?",
  "What does Stitch call himself?",
  "Which Disney movie features a character named Baymax?",
  "Which Disney movie features a young boy named Hiro?",
  "Which Disney princess was raised by a family of bears?",
  "What is the name of the Sultan's daughter in Aladdin?",
  "What kind of animal is Scar in The Lion King?",
  "What is the name of the spider in Toy Story?",
  "What is the name of Mother Gothel's magical flower?",
  "What is the name of the main character in Brave?",
  "What is the name of the main character in Turning Red?"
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
  if (!installed.has("zanko-content-geography-world-1")) await moveGeographyToWorld(db);
  for (const bank of banks) {
    const marker = `zanko-content-${bank.key}-${bank.revision || 1}`;
    if (installed.has(marker)) continue;
    await installBank(db, bank, marker);
  }
  const imageMarker = "zanko-content-category-art-1";
  const partyArt = new Set(["emojis","who-am-i","familiar-sound"]);
  const partyImageMarker = "zanko-content-party-category-art-1";
  if (!installed.has(imageMarker)) await installCategoryArt(db, imageMarker, banks.filter(bank => bank.image && !partyArt.has(bank.key)));
  if (!installed.has(partyImageMarker)) await installCategoryArt(db, partyImageMarker, banks.filter(bank => bank.image && partyArt.has(bank.key)));

  const photoArtMarker = "zanko-content-photo-category-art-2";
  if (!installed.has(photoArtMarker)) {
    await installCategoryArt(db, photoArtMarker, banks.filter(bank => ["zoom","cars","brands"].includes(bank.key)));
  }

  const marker = "zanko-content-deen-review-1";
  if (!installed.has(marker)) await installDeenReview(db, marker);
  const verseMarker = "zanko-content-deen-verses-1";
  if (!installed.has(verseMarker)) await installDeenVerses(db, verseMarker);
}

async function installCategoryArt(db, marker, artBanks) {
  const { results: categories } = await db.prepare("SELECT id,name_en,name_ar FROM game_categories").all();
  const updates = [];
  for (const bank of artBanks) {
    const category = categories.find(category => category.id === bank.key)
      || categories.find(category => [category.id, category.name_en, category.name_ar]
        .some(value => bank.aliases.has(normalize(value))));
    if (!category) continue;
    updates.push(db.prepare(`
      UPDATE game_categories SET image_url=?,updated_at=?
      WHERE id=? AND (trim(COALESCE(image_url,''))='' OR image_url=?)
        AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
    `).bind(bank.image,new Date().toISOString(),category.id,bank.previousImage || '',marker));
  }
  await db.batch([...updates, db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker)]);
}

async function findGroup(db, nameEn, nameAr) {
  const {results} = await db.prepare("SELECT name_en, name_ar FROM game_category_groups ORDER BY sort_order").all();
  return results.find(group=>normalize(group.name_en)===normalize(nameEn))
    || results.find(group=>(nameEn==="World" && normalize(group.name_en)==="worldn") || normalize(group.name_ar)===normalize(nameAr))
    || {name_en:nameEn,name_ar:nameAr};
}

async function moveGeographyToWorld(db) {
  const marker="zanko-content-geography-world-1";
  const group=await findGroup(db,"World","العالم");
  await db.batch([
    db.prepare(`UPDATE game_categories SET group_en=?,group_ar=?,updated_at=?
      WHERE id=(SELECT id FROM game_categories WHERE id='geography' OR lower(trim(name_en))='geography'
        ORDER BY CASE WHEN id='geography' THEN 0 ELSE 1 END,sort_order LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)`)
      .bind(group.name_en,group.name_ar,new Date().toISOString(),marker),
    db.prepare(`INSERT OR IGNORE INTO jalsa_preview_updates
      SELECT ? WHERE EXISTS (SELECT 1 FROM game_categories WHERE id='geography' OR lower(trim(name_en))='geography')`).bind(marker)
  ]);
}

async function installBank(db, bank, marker) {
  const categories = await db.prepare("SELECT id,name_en,name_ar,group_en,group_ar FROM game_categories").all();
  const matches = categories.results.filter(category =>
    [category.id,category.name_en,category.name_ar].some(value => bank.aliases.has(normalize(value))));
  const existing = matches.find(category => normalize(category.name_en) === normalize(bank.nameEn)) || matches[0];
  const group = await findGroup(db,bank.groupEn,bank.groupAr);
  const id = existing?.id || bank.categoryId || bank.key;
  const now = new Date().toISOString();
  const statements = [];
  if (!existing) statements.push(db.prepare(`
    INSERT OR IGNORE INTO game_categories
      (id,name_en,name_ar,icon,group_en,group_ar,sort_order,created_at,updated_at)
      VALUES (?,?,?,?,?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM game_categories),?,?)
  `).bind(id,bank.nameEn,bank.nameAr,bank.icon,group.name_en,group.name_ar || bank.groupAr,now,now));
  if (bank.retiredNumbers?.length) {
    const retiredIds = bank.retiredNumbers.map(number => "zanko-" + bank.key + "-" + number);
    statements.push(db.prepare(`
      DELETE FROM game_questions
      WHERE game_type='zanko' AND category_id=? AND id IN (${retiredIds.map(() => "?").join(",")})
        AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
    `).bind(id,...retiredIds,marker));
  }
  if (bank.replaceSeeded) statements.push(db.prepare(`
    DELETE FROM game_questions
    WHERE game_type='zanko' AND category_id=? AND id GLOB ?
      AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
  `).bind(id,"zanko-"+bank.key+"-[0-9]*",marker));
  if (bank.key === "disney-expansion") statements.push(db.prepare(`
    DELETE FROM game_questions
    WHERE game_type='zanko' AND category_id=? AND question_en IN (${weakLegacyDisney.map(() => "?").join(",")})
      AND NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
  `).bind(id,...weakLegacyDisney,marker));
  const questionsPerStatement = 10;
  for (let offset = 0; offset < bank.questions.length; offset += questionsPerStatement) {
    const questions = bank.questions.slice(offset, offset + questionsPerStatement);
    const rows = questions.map(() => "(?,?,?,?,?,?,?,?,?)").join(",");
    const values = questions.flatMap(([difficulty, questionEn, questionAr, answerEn, answerAr, mediaUrl, mediaType, answerMediaUrl, originalNumber], index) =>
      [`zanko-${bank.key}-${originalNumber ?? offset + index + 1}`, difficulty, questionEn, questionAr, answerEn, answerAr, mediaUrl || null, mediaType || (mediaUrl ? "image" : "none"), answerMediaUrl || null]);
    statements.push(db.prepare(`
      WITH incoming(id,difficulty,question_en,question_ar,answer_en,answer_ar,media_url,media_type,answer_media_url) AS (VALUES ${rows})
      INSERT OR IGNORE INTO game_questions
        (id,game_type,category_id,difficulty,question_en,question_ar,answer_en,answer_ar,media_type,media_url,answer_media_type,answer_media_url,created_at,updated_at)
      SELECT id,'zanko',?,difficulty,question_en,question_ar,answer_en,answer_ar,
             media_type,media_url,CASE WHEN answer_media_url IS NULL THEN 'none' ELSE 'image' END,answer_media_url,?,?
      FROM incoming
      WHERE NOT EXISTS (SELECT 1 FROM jalsa_preview_updates WHERE id=?)
    `).bind(...values,id,now,now,marker));
  }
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
    ...edits.map(([id, oldEn, oldAr, en, ar]) => db.prepare(`
      UPDATE game_questions SET question_en=?,question_ar=?,updated_at=?
      WHERE id=? AND question_en=? AND question_ar=?
    `).bind(en,ar,new Date().toISOString(),id,oldEn,oldAr)),
    db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker)
  ]);
}

async function installDeenVerses(db, marker) {
  const seeded = await db.prepare("SELECT id FROM jalsa_preview_updates WHERE id='islam-questions-v2-deen'").first();
  if (!seeded) return;
  const statements = [];
  const now = new Date().toISOString();
  for (let offset = 0; offset < deenVerseEdits.length; offset += 12) {
    const edits = deenVerseEdits.slice(offset, offset + 12);
    const tuples = edits.map(() => "(?,?,?,?,?,?,?)").join(",");
    const values = edits.flatMap(([number, original, revised, en, ar, answerEn, answerAr]) =>
      ["islam-v2-deen-" + number, original, revised, en, ar, answerEn, answerAr]);
    statements.push(db.prepare(`
      WITH edits(id,original,revised,question_en,question_ar,answer_en,answer_ar) AS (VALUES ${tuples})
      UPDATE game_questions AS q SET question_en=edits.question_en, question_ar=edits.question_ar,
        answer_en=CASE WHEN q.id='islam-v2-deen-175' THEN edits.answer_en ELSE q.answer_en END,
        answer_ar=CASE WHEN q.id='islam-v2-deen-175' THEN edits.answer_ar ELSE q.answer_ar END,
        updated_at=?
      FROM edits
      WHERE q.id=edits.id AND q.question_ar IN (edits.original,edits.revised)
    `).bind(...values,now));
  }
  statements.push(db.prepare("INSERT OR IGNORE INTO jalsa_preview_updates VALUES (?)").bind(marker));
  await db.batch(statements);
}
