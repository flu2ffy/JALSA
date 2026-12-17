import { additionalQuestions, originalPromptsAr } from "./white-lie-questions.js";
import { curatedQuestions, retainedQuestionIds } from "./white-lie-curated.js";
import { extraWhiteLieQuestions } from "./white-lie-expansion.js";
import { whiteLieQuestionDetails } from "./white-lie-details.js";
import { refreshedWhiteLie } from "./white-lie-refresh.js";

const roundsPerGame = 10;
const revealDuration = 13000;
const discussionDuration = 15000;
const connectedWindow = 20000;
const roomLifetime = 6 * 60 * 60 * 1000;
const categories = ["science", "geography", "history", "general"];
const difficultyLevels = ["medium", "hard"];
const reportReasons = ["answer", "wording", "difficulty"];
const questions = [
  ["How many hearts does an octopus have?", 3],
  ["Rounded to the nearest Earth day, how long does Venus take to spin once?", 243],
  ["How many legs does a lobster have, counting its claws?", 10],
  ["How many eyes does a honeybee have?", 5],
  ["In centimetres, how wide was the ear span of the English Lop rabbit measured by Guinness World Records in 2003?", 79],
  ["Rounded to the nearest centimetre, how long were Diana Armstrong’s fingernails combined when Guinness measured them in 2022?", 1307],
  ["How many teeth are in a full set of adult human teeth, including wisdom teeth?", 32],
  ["How many bones are in the standard adult human skeleton?", 206],
  ["Rounded to the nearest Earth day, how long is a year on Mercury?", 88],
  ["How many chambers does a human heart have?", 4],
  ["How many pairs of ribs does a typical adult human have?", 12],
  ["How many black keys are on a standard 88-key piano?", 36],
  ["How many spots are on all six faces of a standard die combined?", 21],
  ["How many tiles, including blanks, come in standard English Scrabble?", 100],
  ["How many eyes would nine honeybees have altogether?", 45],
  ["If 14 octopuses each had one hat per arm, how many hats would they need?", 112],
  ["How many zeros are in a googol?", 100],
  ["How many squares of all sizes are on a standard 8-by-8 chessboard?", 204],
  ["How many Earth minutes are in one full day?", 1440],
  ["Rounded to the nearest Earth year, how long does Neptune take to orbit the Sun?", 165],
  ["How many individual tentacles and arms combined does a typical squid have?", 10],
  ["How many pieces does a completed Rubik’s Cube have on its outside, counting each physical piece once?", 26],
  ["In centimetres, how long was Darius the Flemish giant rabbit when measured in 2010?", 129]
];
const originalQuestions = questions.map(([prompt, answer], index) => ({
  id: String(index), prompt, promptAr: originalPromptsAr[index], answer
}));

const previousDefaults = new Map([...originalQuestions, ...additionalQuestions].map(question => [question.id, question]));
const stockBeforeRefresh = new Map([...previousDefaults, ...curatedQuestions.map(q => [q.id, q]), ...extraWhiteLieQuestions.map(q => [q.id, q])]);
const bankVersion = 5;
const bankJson = questions => JSON.stringify({ version: bankVersion, questions });

function refreshStock(questions) {
  return questions.map(question => {
    const stock = stockBeforeRefresh.get(question.id);
    const newer = refreshedWhiteLie[question.id];
    if (!stock || !newer || ["prompt", "promptAr", "answer", "answerAr"].some(key => (stock[key] ?? "") !== (question[key] ?? ""))) return question;
    return { id: question.id, ...newer, enabled: question.enabled !== false };
  });
}

function withDetails(question) {
  return { ...whiteLieQuestionDetails(question), ...question };
}

function addExpansion(questions) {
  const used = new Set(questions.flatMap(question => [question.id, folded(question.prompt)]));
  return [...questions, ...extraWhiteLieQuestions.filter(question => !used.has(question.id) && !used.has(folded(question.prompt))).map(withDetails)];
}

function updateQuestionBank(saved) {
  const legacy = Array.isArray(saved);
  const entries = legacy ? saved : saved.questions;
  if (!legacy && saved.version >= 2) return addExpansion(entries.map(question => {
    const fixDryIce = question.id === "curated-num-58" && question.answer === -79 &&
      question.prompt === curatedQuestions.find(candidate => candidate.id === question.id)?.prompt;
    return withDetails(fixDryIce ? { ...question, answer: -78 } : question);
  }));
  const translated = entries.map(question => {
    if (!legacy) return question;
    const original = previousDefaults.get(question.id);
    return original?.prompt === question.prompt ? { ...original, ...question } : question;
  });

  const kept = translated.filter(question => {
    const original = previousDefaults.get(question.id);
    if (!original || retainedQuestionIds.has(question.id)) return true;
    return question.prompt !== original.prompt || question.promptAr !== original.promptAr ||
      question.answer !== original.answer || question.answerAr !== original.answerAr ||
      JSON.stringify(question.aliases || []) !== JSON.stringify(original.aliases || []);
  });
  const existing = new Set(kept.flatMap(question => [question.id, folded(question.prompt)]));
  const additions = legacy ? [...additionalQuestions.filter(question => retainedQuestionIds.has(question.id)), ...curatedQuestions] : curatedQuestions;
  return addExpansion([...kept, ...additions.filter(question => !existing.has(question.id) && !existing.has(folded(question.prompt)))].map(withDetails));
}

function folded(value, arabic = false) {
  const normalized = String(value).normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[’'‘]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return arabic ? normalized.replace(/(^| )ال(?=[\u0621-\u064A]{2})/g, "$1") : normalized.replace(/^(?:the|an?) /, "");
}

function answersMatch(first, second) {
  if (!first || !second) return false;
  if (first === second) return true;
  const ar = /[\u0600-\u06ff]/.test(first) && /[\u0600-\u06ff]/.test(second);
  const identity = folded(first, ar);
  return Boolean(identity && identity === folded(second, ar));
}

function wholeNumber(value) {
  if (typeof value === "number") return Number.isSafeInteger(value) ? value : null;
  if (typeof value !== "string" || value.length > 40) return null;
  const text = value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/^−/, "-");
  if (!/^[+-]?\d+$/.test(text) && !/^[+-]?\d{1,3}([,٬ \u00a0\u202f])\d{3}(?:\1\d{3})*$/.test(text)) return null;
  const number = Number(text.replace(/[,٬ \u00a0\u202f]/g, ""));
  return Number.isSafeInteger(number) ? number : null;
}

function wordAnswer(value) {
  if (typeof value !== "string" || value.length > 90) return "";
  const word = value.replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
  return word.length <= 60 && /\p{L}/u.test(word) ? word : "";
}

function chooseQuestions(bank, previous = []) {
  const deck = [];
  const recent = new Set(previous.map(question => question.id).filter(Boolean));
  const available = shuffle(bank.filter(question => question.enabled !== false));
  const used = new Set();
  const topicCounts = new Map();
  function pick(candidates) {
    const unused = candidates.filter(question => !used.has(question.id));
    const next = unused.sort((a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)) ||
      (topicCounts.get(a.category) || 0) - (topicCounts.get(b.category) || 0))[0];
    if (!next) return;
    used.add(next.id);
    topicCounts.set(next.category, (topicCounts.get(next.category) || 0) + 1);
    deck.push(next);
  }
  for (const word of [false, true]) {
    const type = available.filter(question => (typeof question.answer === "string") === word);
    const start = deck.length;
    for (const [difficulty, count] of [["medium", 3], ["hard", 2]]) {
      for (let n = 0; n < count; n++) pick(type.filter(question => question.difficulty === difficulty));
    }
    while (deck.length < start + 5 && type.some(question => !used.has(question.id))) pick(type);
  }
  while (deck.length < roundsPerGame && available.some(question => !used.has(question.id))) pick(available);
  const spare = available.filter(question => !used.has(question.id));
  const reserve = [false, true].flatMap(word => spare.filter(question => (typeof question.answer === "string") === word).slice(0, 8));
  return { deck: shuffle(deck), reserve };
}

function reply(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function error(message, status = 400) {
  return reply({ error: message }, status);
}

async function loadQuestionBank(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS white_lie_question_bank (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, questions TEXT NOT NULL)").run();
  const query = db.prepare("SELECT revision, questions FROM white_lie_question_bank WHERE id = 1");
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await query.first();
    if (!row) {
      const retained = [...previousDefaults.values()].filter(question => retainedQuestionIds.has(question.id));
      await db.prepare("INSERT OR IGNORE INTO white_lie_question_bank VALUES (1, 0, ?)")
        .bind(bankJson(refreshStock(addExpansion([...retained, ...curatedQuestions].map(withDetails))))).run();
      continue;
    }
    const saved = JSON.parse(row.questions);
    if (saved.version >= bankVersion) return { revision: row.revision, questions: saved.questions };
    const migrated = refreshStock(saved.version === 4 ? saved.questions : updateQuestionBank(saved));
    const changed = await db.prepare("UPDATE white_lie_question_bank SET revision = revision + 1, questions = ? WHERE id = 1 AND revision = ?")
      .bind(bankJson(migrated), row.revision).run();
    if (changed.meta.changes) return { revision: row.revision + 1, questions: migrated };
  }
  throw new Error("Could not load the White Lie question bank.");
}

export async function whiteLieAdminRequest(request, env) {
  const bank = await loadQuestionBank(env.DB);
  if (request.method === "GET") return reply({ ...bank, reports: await loadReports(env.DB) });
  if (!["POST", "PATCH", "DELETE"].includes(request.method)) return error("Method not allowed.", 405);
  let body;
  try { body = await request.json(); } catch { return error("Invalid request."); }
  if (request.method === "POST" && body?.action === "reviewReports") {
    if (typeof body.id !== "string" || body.id.length > 70) return error("Question not found.", 404);
    await ensureReports(env.DB);
    await env.DB.prepare("UPDATE white_lie_reports SET reviewed = 1 WHERE question_id = ? AND reviewed = 0").bind(body.id).run();
    return reply({ ...bank, reports: await loadReports(env.DB) });
  }
  if (!body || body.revision !== bank.revision) return error("The question bank changed. Reload it and try again.", 409);
  const index = bank.questions.findIndex(question => question.id === body.id);
  if (request.method !== "POST" && index < 0) return error("Question not found.", 404);
  if (request.method === "DELETE") {
    if (bank.questions.length <= roundsPerGame) return error("Keep at least 10 questions for a full game.", 409);
    bank.questions.splice(index, 1);
  } else {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const promptAr = typeof body.promptAr === "string" ? body.promptAr.trim() : "";
    if (!prompt || !promptAr || prompt.length > 240 || promptAr.length > 240) return error("Enter both questions, up to 240 characters each.");
    const isWord = body.type === "word";
    const answer = isWord ? wordAnswer(body.answer) : wholeNumber(body.answer);
    const answerAr = isWord ? wordAnswer(body.answerAr) : undefined;
    if (isWord ? !answer || !answerAr : answer === null) return error(isWord ? "Enter the correct word in both languages." : "Enter a whole-number answer.");
    const rawAliases = body.aliases;
    if (isWord && (!Array.isArray(rawAliases) || rawAliases.length > 20 || rawAliases.some(alias => !wordAnswer(alias)))) {
      return error("Enter up to 20 alternate spellings or synonyms, separated by commas.");
    }
    const aliases = isWord ? [...new Set(rawAliases.map(wordAnswer))] : undefined;
    if (bank.questions.some((question, position) => position !== index &&
      (folded(question.prompt) === folded(prompt) || folded(question.promptAr || "") === folded(promptAr)))) {
      return error("That question is already in the bank.", 409);
    }
    const category = body.category || "general";
    const difficulty = body.difficulty || "medium";
    if (!categories.includes(category) || !difficultyLevels.includes(difficulty)) return error("Choose a valid topic and difficulty.");
    const explanation = typeof body.explanation === "string" ? body.explanation.trim() : "";
    const explanationAr = typeof body.explanationAr === "string" ? body.explanationAr.trim() : "";
    if (explanation.length > 400 || explanationAr.length > 400 || Boolean(explanation) !== Boolean(explanationAr)) {
      return error("Enter both reveal notes, up to 400 characters each, or leave both blank.");
    }
    const sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";
    if (sourceUrl) {
      try {
        const source = new URL(sourceUrl);
        if (!["https:", "http:"].includes(source.protocol) || source.username || source.password || sourceUrl.length > 500) throw new Error();
      } catch { return error("Enter a valid HTTP or HTTPS source link."); }
    }
    const question = { id: body.id, prompt, promptAr, answer, answerAr, aliases, category, difficulty,
      explanation, explanationAr, sourceUrl, enabled: body.enabled !== false };
    if (request.method === "POST") {
      if (bank.questions.length >= 500) return error("The question bank can hold up to 500 questions.", 409);
      bank.questions.push({ ...question, id: crypto.randomUUID() });
    } else {
      bank.questions[index] = question;
    }
  }
  if (bank.questions.filter(question => question.enabled !== false).length < roundsPerGame) {
    return error("Keep at least 10 enabled questions for a full game.", 409);
  }
  const updated = await env.DB.prepare("UPDATE white_lie_question_bank SET revision = revision + 1, questions = ? WHERE id = 1 AND revision = ?")
    .bind(bankJson(bank.questions), bank.revision).run();
  if (!updated.meta.changes) return error("The question bank changed. Reload it and try again.", 409);
  return reply({ revision: bank.revision + 1, questions: bank.questions, reports: await loadReports(env.DB) });
}

function roundQuestion(round) {
  if (typeof round.question === "number") return originalQuestions[round.question];
  if (Array.isArray(round.question)) {
    const [prompt, answer] = round.question;
    return originalQuestions.find(question => question.prompt === prompt) || { prompt, answer };
  }
  return round.question;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const random = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [shuffled[i], shuffled[random]] = [shuffled[random], shuffled[i]];
  }
  return shuffled;
}

const roomStorage = new WeakMap();
const reportStorage = new WeakMap();

function ensureRooms(db) {
  if (!roomStorage.has(db)) roomStorage.set(db, Promise.all([
    db.prepare("CREATE TABLE IF NOT EXISTS white_lie_rooms (code TEXT PRIMARY KEY, revision INTEGER NOT NULL, expires INTEGER NOT NULL, state TEXT NOT NULL)").run(),
    db.prepare("CREATE TABLE IF NOT EXISTS white_lie_presence (room TEXT NOT NULL, player TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY (room, player))").run()
  ]).catch(error => { roomStorage.delete(db); throw error; }));
  return roomStorage.get(db);
}

function ensureReports(db) {
  if (!reportStorage.has(db)) reportStorage.set(db, db.prepare(`CREATE TABLE IF NOT EXISTS white_lie_reports (
    room TEXT NOT NULL, round_id TEXT NOT NULL, reporter TEXT NOT NULL, question_id TEXT NOT NULL,
    prompt TEXT NOT NULL, prompt_ar TEXT, reason TEXT NOT NULL, created INTEGER NOT NULL, reviewed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (room, round_id, reporter)
  )`).run().catch(error => { reportStorage.delete(db); throw error; }));
  return reportStorage.get(db);
}

async function loadReports(db) {
  await ensureReports(db);
  const result = await db.prepare(`SELECT question_id AS questionId, MAX(prompt) AS prompt, MAX(prompt_ar) AS promptAr,
    reason, COUNT(*) AS count FROM white_lie_reports WHERE reviewed = 0 GROUP BY question_id, reason
    ORDER BY MAX(created) DESC LIMIT 250`).all();
  return result.results;
}

function roomPlayers(room) {
  return room.players.filter(player => !player.removed);
}

function roundPlayers(room) {
  const roster = roomPlayers(room);
  return room.round?.participants ? roster.filter(player => room.round.participants.includes(player.id)) : roster;
}

function roundProgress(room) {
  const players = roundPlayers(room);
  const submitted = players.filter(player => Object.hasOwn(room.round?.answers || {}, player.id)).length;
  const voted = players.filter(player => Object.hasOwn(room.round?.votes || {}, player.id)).length;
  return { eligible: players.length, submitted, voted };
}

async function touchPresence(db, code, token, now) {
  await db.prepare(`INSERT INTO white_lie_presence (room, player, seen) VALUES (?, ?, ?)
    ON CONFLICT(room, player) DO UPDATE SET seen = excluded.seen WHERE white_lie_presence.seen < ?`)
    .bind(code, token, now, now - 5000).run();
}

async function respond(db, code, room, token, lang, extras = {}) {
  const host = room.host === token;
  const player = roomPlayers(room).find(entry => entry.id === token);
  const present = new Set();
  if (host && room.players.length) {
    const recent = await db.prepare("SELECT player FROM white_lie_presence WHERE room = ? AND seen >= ?")
      .bind(code, Date.now() - connectedWindow).all();
    recent.results.forEach(entry => present.add(entry.player));
  }
  const round = room.round;
  const question = round && roundQuestion(round);
  const reveal = room.phase === "results" || room.phase === "finished";
  const scored = reveal && !round?.discarded;
  const options = round?.options?.map(option => ({
    id: option.id,
    value: option.id === round.correctId && question.answerAr && (scored ? lang === "ar" : room.language === "ar")
      ? question.answerAr : option.value,
    own: Boolean(player && option.authors.includes(token)),
    ...(scored && {
      correct: option.id === round.correctId,
      authors: option.authors.map(id => room.players.find(entry => entry.id === id)?.name).filter(Boolean),
      votes: Object.values(round.votes).filter(id => id === option.id).length,
      voters: Object.entries(round.votes)
        .filter(([, id]) => id === option.id)
        .map(([id]) => room.players.find(entry => entry.id === id)?.name)
        .filter(Boolean)
    })
  }));
  const progress = roundProgress(room);
  const canPlay = Boolean(player && roundPlayers(room).some(entry => entry.id === token));
  const voteBreakdown = host && scored ? Object.entries(round.votes).flatMap(([voter, optionId]) => {
    const option = options?.find(entry => entry.id === optionId);
    const name = room.players.find(entry => entry.id === voter)?.name;
    if (!name || !option) return [];
    return [{
      voter: name, answer: option.value, correct: option.correct,
      scorers: option.correct ? [name] : option.authors,
      points: option.correct ? 5 : 3
    }];
  }) : undefined;
  const state = {
    phase: room.phase, language: room.language || "en", host, player: Boolean(player), canPlay,
    roundNumber: room.roundNumber, roundCount: roundsPerGame, roundId: round?.id,
    question: question ? (lang === "ar" ? question.promptAr || question.prompt : question.prompt) : null,
    answerType: question ? (typeof question.answer === "string" ? "word" : "number") : null,
    category: question?.category, difficulty: question?.difficulty,
    explanation: scored ? (lang === "ar" ? question.explanationAr : question.explanation) : undefined,
    sourceUrl: scored ? question?.sourceUrl : undefined,
    discarded: Boolean(reveal && round?.discarded), pauseReason: room.pauseReason,
    nextRoundInMs: room.phase === "results" ? Math.max(0, (room.nextRoundAt || 0) - Date.now()) : null,
    votingInMs: room.phase === "discussion" ? Math.max(0, room.votingAt - Date.now()) : null,
    players: roomPlayers(room).map(entry => ({
      name: entry.name, score: entry.score, me: entry.id === token, away: Boolean(entry.away),
      points: scored ? (round.points[entry.id] || 0) : 0,
      ...(room.phase === "finished" && room.matchStatsVersion === 1 && entry.matchStats && { matchStats: {
        correct: entry.matchStats.correct, fooled: entry.matchStats.fooled, bluffsPicked: entry.matchStats.bluffsPicked,
        peopleFooled: entry.fooledBy?.length || 0
      } }),
      ...(host && {
        connected: present.has(entry.id) || Date.now() - (entry.joinedAt || 0) <= connectedWindow,
        waiting: roundPlayers(room).includes(entry) && (room.phase === "answering" ? !Object.hasOwn(round.answers, entry.id) :
          room.phase === "voting" && !Object.hasOwn(round.votes, entry.id))
      })
    })),
    ...progress,
    answered: Boolean(player && round && Object.hasOwn(round.answers, token)),
    myVote: player && round ? round.votes[token] : null,
    options: options || [],
    voteBreakdown
  };
  return reply({ ...extras, state });
}

function startRound(room, replace = false) {
  const active = roomPlayers(room).filter(player => !player.away);
  const index = replace ? room.roundNumber - 1 : room.roundNumber;
  if (active.length < 2) {
    room.phase = "paused";
    room.pauseReason = "players";
    room.replaceOnResume = replace;
    return;
  }
  if (replace) {
    const previous = roundQuestion(room.round);
    const sameType = question => typeof question.answer === typeof previous.answer;
    const sameDifficulty = question => question.difficulty === previous.difficulty;
    const spare = room.reserve || [];
    const rankings = [
      question => sameType(question) && sameDifficulty(question) && question.category === previous.category,
      question => sameType(question) && sameDifficulty(question),
      sameType
    ];
    let spareIndex = -1;
    for (const matches of rankings) {
      spareIndex = spare.findIndex(matches);
      if (spareIndex >= 0) break;
    }
    if (spareIndex < 0) {
      const future = room.deck.findIndex((question, position) => position > index && typeof question === "object" &&
        sameType(question) && sameDifficulty(question));
      if (future >= 0 && spare.length) {
        const replacement = spare.shift();
        room.deck[index] = room.deck[future];
        room.deck[future] = replacement;
      } else if (spare.length) room.deck[index] = spare.shift();
      else {
        room.phase = "paused";
        room.pauseReason = "questions";
        room.replaceOnResume = true;
        return;
      }
    } else {
      room.deck[index] = spare.splice(spareIndex, 1)[0];
    }
  }
  room.roundNumber = index + 1;
  room.round = { id: crypto.randomUUID(), question: room.deck[index], answers: {}, votes: {},
    participants: active.map(player => player.id) };
  room.phase = "answering";
  delete room.pauseReason;
  delete room.nextRoundAt;
  delete room.votingAt;
}

function finishWithoutScoring(room) {
  room.round.discarded = true;
  room.round.points = {};
  room.round.options = [];
  room.phase = "results";
  room.nextRoundAt = Date.now() + revealDuration;
}

function advanceIfReady(room) {
  const round = room.round;
  const roster = roundPlayers(room);
  if (room.phase === "answering" && roster.every(player => Object.hasOwn(round.answers, player.id))) {
    if (roster.length < 2) return finishWithoutScoring(room);
    const correct = roundQuestion(round).answer;
    const options = new Map();
    for (const { id } of roster) {
      const value = round.answers[id];
      const key = typeof value === "number" ? value : folded(value, /[\u0600-\u06ff]/.test(value));
      if (!options.has(key)) options.set(key, { id: crypto.randomUUID(), value, authors: [] });
      options.get(key).authors.push(id);
    }
    const bluffs = [...options.values()];
    if (roster.some(player => bluffs.every(option => option.authors.includes(player.id)))) return finishWithoutScoring(room);
    round.correctId = crypto.randomUUID();
    round.options = shuffle([{ id: round.correctId, value: correct, authors: [] }, ...bluffs]);
    room.phase = "discussion";
    room.votingAt = Date.now() + discussionDuration;
  } else if (room.phase === "voting" && roster.every(player => Object.hasOwn(round.votes, player.id))) {
    if (!roster.length) return finishWithoutScoring(room);
    const points = {};
    for (const { id } of roster) {
      const selected = round.options.find(option => option.id === round.votes[id]);
      const voter = roster.find(player => player.id === id);
      if (selected.id === round.correctId) {
        points[id] = (points[id] || 0) + 5;
        if (voter.matchStats) voter.matchStats.correct++;
      } else {
        if (voter.matchStats) voter.matchStats.bluffsPicked++;
        for (const author of selected.authors) {
          points[author] = (points[author] || 0) + 3;
          const player = roster.find(entry => entry.id === author);
          if (player?.matchStats) {
            player.matchStats.fooled++;
            player.fooledBy ||= [];
            if (!player.fooledBy.includes(id)) player.fooledBy.push(id);
          }
        }
      }
    }
    round.points = points;
    roomPlayers(room).forEach(player => { player.score += points[player.id] || 0; });
    room.phase = room.roundNumber === roundsPerGame ? "finished" : "results";
    if (room.phase === "results") room.nextRoundAt = Date.now() + revealDuration;
    const question = roundQuestion(round);
    if (question.id) {
      const history = room.reportable || [];
      room.reportable = [...history, { roundId: round.id, id: question.id, prompt: question.prompt, promptAr: question.promptAr,
        participants: Object.keys(round.answers) }].slice(-30);
    }
  }
}

function openVoting(room) {
  room.phase = "voting";
  delete room.votingAt;
}

function removePlayer(room, player) {
  player.removed = true;
  if (room.phase === "lobby") {
    room.players = roomPlayers(room);
    return;
  }
  if (!["answering", "discussion", "voting"].includes(room.phase)) return;
  const round = room.round;
  const roster = roundPlayers(room);
  if (roster.length < 2) return finishWithoutScoring(room);
  if (round.options) {
    const active = new Set(roster.map(entry => entry.id));
    const retained = round.options.filter(option => option.id === round.correctId || option.authors.some(id => active.has(id)));
    if (roster.some(entry => retained.filter(option => !option.authors.includes(entry.id)).length < 2)) {
      return finishWithoutScoring(room);
    }
    const valid = new Set(retained.map(option => option.id));
    round.options = retained;
    for (const [voter, id] of Object.entries(round.votes)) {
      if (!active.has(voter) || !valid.has(id)) delete round.votes[voter];
    }
  }
  advanceIfReady(room);
}

function applyHostAction(room, action, body, questionBank) {
  if (action === "language") {
    if (room.phase !== "lobby" || !["en", "ar"].includes(body.language)) return "Choose the answer language in the lobby.";
    room.language = body.language;
  } else if (action === "start") {
    if (!["lobby", "finished"].includes(room.phase)) return "A game is already in progress.";
    const chosen = chooseQuestions(questionBank.questions, room.deck);
    if (roomPlayers(room).length < 2) return "At least 2 players need to join.";
    if (chosen.deck.length < roundsPerGame) return "Keep at least 10 enabled questions for a full game.";
    room.deck = chosen.deck;
    room.reserve = chosen.reserve;
    room.roundNumber = 0;
    room.matchStatsVersion = 1;
    roomPlayers(room).forEach(player => {
      player.score = 0;
      player.away = false;
      player.matchStats = { correct: 0, fooled: 0, bluffsPicked: 0 };
      player.fooledBy = [];
    });
    startRound(room);
  } else if (action === "reopen") {
    room.players = roomPlayers(room);
    room.players.forEach(player => { player.away = false; });
    room.phase = "lobby";
    room.roundNumber = 0;
    delete room.round;
    delete room.nextRoundAt;
    delete room.votingAt;
    delete room.pauseReason;
  } else if (action === "resume") {
    if (room.phase !== "paused" || room.pauseReason !== "players") return "That action is unavailable right now.";
    if (roomPlayers(room).filter(player => !player.away).length < 2) return "At least 2 players need to join.";
    startRound(room, room.replaceOnResume);
  } else if (action === "openVoting") {
    if (room.phase !== "discussion") return "That action is unavailable right now.";
    openVoting(room);
  } else if (action === "remove") {
    const player = roomPlayers(room).find(entry => entry.name === body.name);
    if (!player) return "Player not found.";
    removePlayer(room, player);
  } else if (action === "continue") {
    if (!["answering", "voting"].includes(room.phase)) return "That action is unavailable right now.";
    const responses = room.phase === "answering" ? room.round.answers : room.round.votes;
    const roster = roundPlayers(room);
    for (const player of roster) {
      if (!Object.hasOwn(responses, player.id)) player.away = true;
    }
    room.round.participants = roster.filter(player => Object.hasOwn(responses, player.id)).map(player => player.id);
    advanceIfReady(room);
  }
}

const hostActions = ["start", "language", "reopen", "resume", "openVoting", "remove", "continue"];

function applyAction(room, action, token, body, questionBank) {
  const player = roomPlayers(room).find(entry => entry.id === token);
  const round = room.round;
  if (action === "join") {
    if (room.phase !== "lobby") return "This game has already started.";
    if (roomPlayers(room).length >= 10) return "This room is full (10 players).";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 24) return "Enter a name between 1 and 24 characters.";
    if (roomPlayers(room).some(entry => entry.name.toLowerCase() === name.toLowerCase())) return "That name is already in use.";
    room.players.push({ id: token, name, score: 0, joinedAt: Date.now() });
    return;
  }
  if (hostActions.includes(action)) {
    if (room.host !== token) return "Only the host can control the room.";
    if (["continue", "openVoting", "resume"].includes(action) && body.roundId !== round?.id) return "This round has moved on.";
    return applyHostAction(room, action, body, questionBank);
  }
  if (!player) return "Join the room to play.";
  if (body.roundNumber !== room.roundNumber || body.roundId !== round?.id) return "This round has moved on.";
  if (!roundPlayers(room).includes(player)) return "You are sitting out this round.";
  if (action === "answer" && room.phase === "answering") {
    if (Object.hasOwn(round.answers, token)) return "You already submitted an answer.";
    const question = roundQuestion(round);
    const correct = question.answer;
    const isWord = typeof correct === "string";
    const answer = isWord ? wordAnswer(body.answer) : wholeNumber(body.answer);
    if (isWord ? !answer : answer === null) return isWord ? "Enter a word or short phrase." : "Enter a whole number.";
    if (isWord ? [correct, question.answerAr, ...(question.aliases || [])].some(alias => answersMatch(answer, alias)) : answer === correct) {
      return "This is the correct answer. Choose another answer.";
    }
    if (isWord && room.language === "ar" && !(/\p{Script=Arabic}/u.test(answer) && !/\p{Script=Latin}/u.test(answer))) {
      return "Write your bluff in Arabic for this room.";
    }
    if (isWord && room.language !== "ar" && !(/\p{Script=Latin}/u.test(answer) && !/\p{Script=Arabic}/u.test(answer))) {
      return "Write your bluff in English for this room.";
    }
    round.answers[token] = answer;
    advanceIfReady(room);
    return;
  }
  if (action === "vote" && room.phase === "voting") {
    if (Object.hasOwn(round.votes, token)) return "You already voted.";
    const option = round.options.find(entry => entry.id === body.option);
    if (!option || option.authors.includes(token)) return "Choose an answer other than your own.";
    round.votes[token] = option.id;
    advanceIfReady(room);
    return;
  }
  return "That action is unavailable right now.";
}

async function saveReport(db, room, code, token, body) {
  if (!reportReasons.includes(body.reason)) return error("Choose a reason for the report.");
  const question = (room.reportable || []).find(entry => entry.roundId === body.roundId);
  if (!question || (token !== room.host && !question.participants.includes(token))) return error("This round is no longer available to report.", 409);
  await ensureReports(db);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const reporter = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const result = await db.prepare(`INSERT OR IGNORE INTO white_lie_reports
    (room, round_id, reporter, question_id, prompt, prompt_ar, reason, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(code, question.roundId, reporter, question.id, question.prompt, question.promptAr || "", body.reason, Date.now()).run();
  if (!result.meta.changes) return error("You already reported this question for this round.", 409);
  return reply({ reported: true });
}

export async function whiteLieRequest(request, env, url) {
  if (env.WHITE_LIE_PREVIEW !== "1") return error("Not found.", 404);
  const action = url.pathname.split("/").at(-1);
  const lang = url.searchParams.get("lang");
  const method = request.method;
  if (action === "state" ? method !== "GET" : method !== "POST") return error("Method not allowed.", 405);
  if (!["create", "join", "state", "answer", "vote", "report", ...hostActions].includes(action)) return error("Not found.", 404);
  await ensureRooms(env.DB);
  let body = {};
  if (method === "POST") {
    try {
      const raw = await request.text();
      if (raw.length > 2048) return error("Request is too large.", 413);
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body)) return error("Invalid request.");
    } catch { return error("Invalid request."); }
  }
  const now = Date.now();
  if (action === "create") {
    await env.DB.prepare("DELETE FROM white_lie_rooms WHERE expires < ?").bind(now).run();
    await env.DB.prepare("DELETE FROM white_lie_presence WHERE seen < ?").bind(now - roomLifetime).run();
    const host = crypto.randomUUID();
    const room = { host, language: lang === "ar" ? "ar" : "en", players: [], phase: "lobby", roundNumber: 0 };
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = crypto.randomUUID().slice(0, 8).toUpperCase();
      const result = await env.DB.prepare("INSERT OR IGNORE INTO white_lie_rooms VALUES (?, 0, ?, ?)").bind(code, now + roomLifetime, JSON.stringify(room)).run();
      if (result.meta.changes) return respond(env.DB, code, room, host, lang, { code, token: host });
    }
    return error("Could not create a room. Try again.", 503);
  }
  const code = url.searchParams.get("room")?.toUpperCase() || "";
  if (!/^[0-9A-F]{8}$/.test(code)) return error("Enter a valid room code.");
  const session = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  const token = action === "join" ? crypto.randomUUID() : session;
  let questionBank;
  let touched = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    const row = await env.DB.prepare("SELECT revision, state FROM white_lie_rooms WHERE code = ? AND expires > ?").bind(code, now).first();
    if (!row) return error("Room not found or expired.", 404);
    const room = JSON.parse(row.state);
    const player = roomPlayers(room).find(entry => entry.id === token);
    const authorized = Boolean(token && (token === room.host || player));
    if (action !== "join" && action !== "state" && !authorized) return error("Join the room first.", 403);
    if (action === "report") return saveReport(env.DB, room, code, token, body);
    if (player && !touched) {
      touched = true;
      await touchPresence(env.DB, code, token, now);
    }
    if (action === "state") {
      let changed = false;
      if (player?.away) {
        player.away = false;
        changed = true;
      }
      if (room.phase === "results" && (room.nextRoundAt || 0) <= Date.now()) {
        startRound(room, Boolean(room.round.discarded));
        changed = true;
      } else if (room.phase === "discussion" && room.votingAt <= Date.now()) {
        openVoting(room);
        changed = true;
      }
      if (!changed) return respond(env.DB, code, room, token, lang);
    } else {
      if (action === "start" && room.host === token) questionBank ||= await loadQuestionBank(env.DB);
      const message = applyAction(room, action, token, body, questionBank);
      if (message) return error(message, 409);
    }
    const result = await env.DB.prepare("UPDATE white_lie_rooms SET revision = revision + 1, expires = ?, state = ? WHERE code = ? AND revision = ?")
      .bind(now + roomLifetime, JSON.stringify(room), code, row.revision).run();
    if (result.meta.changes) return respond(env.DB, code, room, token, lang, action === "join" ? { token } : {});
  }
  return error("The room is busy. Try again.", 503);
}
