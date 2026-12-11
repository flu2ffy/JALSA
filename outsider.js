import { outsiderQuestions } from "./outsider-questions.js";

const totalRounds = 5;
const minPlayers = 3;
const maxPlayers = 10;
const discussionMs = 18000;
const lifetime = 4 * 60 * 60 * 1000;
const pendingSchema = new WeakMap();
const fixedQuestions = new Map(outsiderQuestions.map(question => [question.id, question]));
const hostActions = new Set(["start", "reopen", "remove", "continue", "vote-now", "next"]);

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
const fail = (error, status = 400) => json({ error }, status);

function prepare(db) {
  if (!pendingSchema.has(db)) pendingSchema.set(db, db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS outsider_rooms (code TEXT PRIMARY KEY, revision INTEGER NOT NULL, expires INTEGER NOT NULL, state TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS outsider_question_edits (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, value TEXT, deleted INTEGER NOT NULL DEFAULT 0)")
  ]).catch(error => { pendingSchema.delete(db); throw error; }));
  return pendingSchema.get(db);
}

async function questionBank(db) {
  const questions = new Map(outsiderQuestions.map(question => [question.id, {
    ...question, category: question.category || question.id.split("-")[0], enabled: true, revision: 0
  }]));
  const result = await db.prepare("SELECT id, revision, value, deleted FROM outsider_question_edits").all();
  for (const row of result.results) {
    if (row.deleted) questions.delete(row.id);
    else {
      const saved = JSON.parse(row.value);
      const category = categories.has(saved.category) ? saved.category : questions.get(row.id)?.category || "everyday";
      questions.set(row.id, { ...saved, category, revision: row.revision });
    }
  }
  return [...questions.values()];
}

const clean = (value, limit) => typeof value === "string" && value.trim().length <= limit ? value.trim() : "";
const categories = new Set(["everyday", "ratings", "minutes", "chance"]);

export async function outsiderAdmin(request, env) {
  const db = env.DB;
  await prepare(db);
  if (request.method === "GET") return json({ questions: await questionBank(db) });
  const method = request.method;
  if (!["POST", "PATCH", "DELETE"].includes(method)) return fail("Method not allowed.", 405);
  let body;
  try { body = await request.json(); } catch { return fail("Invalid request."); }
  if (!body || typeof body !== "object") return fail("Invalid request.");
  const id = method === "POST" ? crypto.randomUUID() : clean(body.id, 80);
  const original = fixedQuestions.get(id);
  const previous = await db.prepare("SELECT revision, deleted, value FROM outsider_question_edits WHERE id=?").bind(id).first();
  if (method !== "POST" && (!id || previous?.deleted || (!previous && !original))) return fail("Question not found.", 404);
  const revision = previous?.revision || 0;
  if (method !== "POST" && revision !== body.revision) return fail("Someone changed this question. Reload it and try again.", 409);
  let question;
  if (method !== "DELETE") {
    const prompt = clean(body.prompt, 220), promptAr = clean(body.promptAr, 220);
    const { min, max, category } = body;
    if (!prompt || !promptAr || !categories.has(category) || !Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max > 99999 || max - min < 1) {
      return fail("Enter both questions and a range from 0 to 99,999 with at least two choices.");
    }
    question = { id, prompt, promptAr, min, max, category, enabled: body.enabled !== false };
  }
  const questions = await questionBank(db);
  const bankWithout = questions.filter(entry => entry.id !== id);
  if (method === "POST" && bankWithout.length >= 800) return fail("This bank already has 800 questions.", 409);
  if (question && bankWithout.some(entry => entry.prompt.toLowerCase() === question.prompt.toLowerCase() || entry.promptAr === question.promptAr)) {
    return fail("That question is already in the bank.", 409);
  }
  if (bankWithout.filter(entry => entry.enabled).length + Number(Boolean(question?.enabled)) < totalRounds) {
    return fail("Keep at least five questions enabled.", 409);
  }
  const serialized = question ? JSON.stringify(question) : null;
  const deleted = method === "DELETE" ? 1 : 0;
  const changed = previous ?
    await db.prepare("UPDATE outsider_question_edits SET revision=revision+1,value=?,deleted=? WHERE id=? AND revision=?")
      .bind(serialized, deleted, id, revision).run() :
    await db.prepare("INSERT OR IGNORE INTO outsider_question_edits VALUES (?,1,?,?)").bind(id, serialized, deleted).run();
  if (!changed.meta.changes) return fail("Someone changed this question. Reload it and try again.", 409);
  return json({ id, question: question ? { ...question, revision: revision + 1 } : null }, method === "POST" ? 201 : 200);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function chooseQuestions(questions, previous) {
  const shuffled = shuffle(questions.filter(question => question.enabled));
  const recent = new Set((previous || []).map(question => question.id));
  const used = new Set();
  const result = [];
  for (const category of shuffle([...categories])) {
    const options = shuffled.filter(question => question.category === category);
    const next = options.find(question => !recent.has(question.id)) || options[0];
    if (next) { used.add(next.id); result.push(next); }
  }
  const remaining = shuffled.filter(question => !used.has(question.id));
  const fresh = remaining.filter(question => !recent.has(question.id));
  const extra = fresh.find(question => !result.some(entry => entry.max === question.max));
  if (extra) result.push(extra);
  return shuffle([...result, ...fresh.filter(question => question !== extra),
    ...remaining.filter(question => recent.has(question.id))].slice(0, totalRounds));
}

function activeRoster(room) {
  return room.players.filter(player => !player.removed);
}
function participants(room) {
  return activeRoster(room).filter(player => room.round?.seats.includes(player.seat));
}
function currentIdentity(room, token) {
  return activeRoster(room).find(player => player.token === token);
}

function publicState(room, token, lang) {
  const viewer = currentIdentity(room, token);
  const host = Boolean(token && room.host === token);
  const { phase, round } = room;
  const participant = Boolean(viewer && round?.seats.includes(viewer.seat));
  const role = participant ? viewer.seat === round.outsider ? "outsider" : "inside" : null;
  const numbersVisible = ["discussion", "voting", "results", "finished"].includes(phase);
  const resultVisible = ["results", "finished"].includes(phase);
  const showPrompt = Boolean(round && (numbersVisible || (phase === "answering" && role === "inside")));
  return {
    host, player: Boolean(viewer), you: viewer?.seat, canPlay: participant,
    phase, role: phase === "answering" ? role : null,
    roundNumber: room.roundNumber, totalRounds, minPlayers, maxPlayers, roundId: round?.id,
    question: showPrompt ? (lang === "ar" ? round.question.promptAr : round.question.prompt) : null,
    range: round ? [round.question.min, round.question.max] : null,
    votingInMs: phase === "discussion" ? Math.max(0, room.opensAt - Date.now()) : null,
    submitted: Object.keys(round?.answers || {}).length,
    voted: Object.keys(round?.votes || {}).length,
    participants: participants(room).length,
    myAnswer: participant ? round.answers[viewer.seat] : undefined,
    myVote: participant ? round.votes[viewer.seat] : undefined,
    players: activeRoster(room).map(player => ({
      seat: player.seat, name: player.name, score: player.score,
      participating: Boolean(round?.seats.includes(player.seat)),
      ...(host && phase === "answering" && { waiting: round.seats.includes(player.seat) && !Object.hasOwn(round.answers, player.seat) }),
      ...(host && phase === "voting" && { waiting: round.seats.includes(player.seat) && !Object.hasOwn(round.votes, player.seat) }),
      ...(numbersVisible && { number: round.answers[player.seat] }),
      ...(resultVisible && { votes: round.tally?.[player.seat] || 0, points: round.points?.[player.seat] || 0 })
    })),
    ...(resultVisible && { outsider: round.outsider, caught: round.caught, discarded: Boolean(round.discarded) })
  };
}

function nextRound(room) {
  const roster = activeRoster(room);
  const candidate = roster.filter(player => player.seat !== room.round?.outsider);
  const outsider = shuffle(candidate.length ? candidate : roster)[0].seat;
  room.round = {
    id: crypto.randomUUID(), question: room.deck[room.roundNumber], outsider,
    seats: roster.map(player => player.seat), answers: {}, votes: {}
  };
  room.roundNumber++;
  room.phase = "answering";
  delete room.opensAt;
}

function discussionOrSkip(room) {
  const { round } = room;
  if (round.seats.length < minPlayers || !round.seats.includes(round.outsider)) {
    room.phase = room.roundNumber === totalRounds ? "finished" : "results";
    round.discarded = true;
    delete room.opensAt;
    return;
  }
  if (round.seats.every(seat => Object.hasOwn(round.answers, seat))) {
    room.phase = "discussion";
    room.opensAt = Date.now() + discussionMs;
  }
}

function finishRound(room) {
  const { round } = room;
  const votes = Object.entries(round.votes);
  const tally = {};
  for (const [, target] of votes) tally[target] = (tally[target] || 0) + 1;
  const outsiderVotes = tally[round.outsider] || 0;
  round.caught = outsiderVotes > 0 && Object.entries(tally).every(([seat, count]) => seat === round.outsider || count < outsiderVotes);
  round.points = {};
  for (const [seat, target] of votes) {
    if (seat !== round.outsider && target === round.outsider) round.points[seat] = 1;
  }
  if (!round.caught) round.points[round.outsider] = 2;
  round.tally = tally;
  for (const player of activeRoster(room)) player.score += round.points[player.seat] || 0;
  room.phase = room.roundNumber === totalRounds ? "finished" : "results";
}

function apply(room, action, token, body, questions) {
  const { round, phase } = room;
  if (action === "join") {
    if (phase !== "lobby") return "This game has already started.";
    const roster = activeRoster(room);
    if (roster.length >= maxPlayers) return "This room is full.";
    const name = clean(body.name, 24);
    if (!name) return "Enter a name between 1 and 24 characters.";
    if (roster.some(player => player.name.toLowerCase() === name.toLowerCase())) return "That name is already in use.";
    room.players.push({ token, seat: crypto.randomUUID(), name, score: 0 });
    return;
  }
  if (hostActions.has(action)) {
    if (room.host !== token) return "Only the host can control the room.";
    if (action === "reopen") {
      room.players = activeRoster(room);
      room.phase = "lobby";
      room.roundNumber = 0;
      delete room.round;
      delete room.opensAt;
      return;
    }
    if (action === "start" || action === "next") {
      if (action === "start" ? !["lobby", "finished"].includes(phase) : phase !== "results") return "That action is unavailable right now.";
      if (activeRoster(room).length < minPlayers) return "At least three players need to join.";
      if (action === "start") {
        if (questions.filter(question => question.enabled).length < totalRounds) return "Keep at least five questions enabled.";
        room.deck = chooseQuestions(questions, room.deck);
        room.roundNumber = 0;
        activeRoster(room).forEach(player => { player.score = 0; });
      }
      nextRound(room);
      return;
    }
    if (action === "remove") {
      if (phase !== "lobby") return "Reopen the lobby to change the player list.";
      const target = activeRoster(room).find(player => player.seat === body.seat);
      if (!target) return "Player not found.";
      target.removed = true;
      return;
    }
    if (body.roundId !== round?.id) return "This round has moved on.";
    if (action === "vote-now" && phase === "discussion") {
      room.phase = "voting";
      delete room.opensAt;
      return;
    }
    if (action === "continue" && phase === "answering") {
      round.seats = round.seats.filter(seat => Object.hasOwn(round.answers, seat));
      discussionOrSkip(room);
      return;
    }
    if (action === "continue" && phase === "voting") {
      if (Object.keys(round.votes).length < 2) return "At least two votes are needed to reveal the round.";
      finishRound(room);
      return;
    }
    return "That action is unavailable right now.";
  }
  const player = currentIdentity(room, token);
  if (!player || !round?.seats.includes(player.seat)) return "Join the room to play.";
  if (body.roundId !== round.id) return "This round has moved on.";
  if (action === "answer" && phase === "answering") {
    if (Object.hasOwn(round.answers, player.seat)) return "You already submitted an answer.";
    const { min, max } = round.question;
    if (!Number.isInteger(body.number) || body.number < min || body.number > max) return "Choose a whole number within the range.";
    round.answers[player.seat] = body.number;
    discussionOrSkip(room);
    return;
  }
  if (action === "vote" && phase === "voting") {
    if (Object.hasOwn(round.votes, player.seat)) return "You already voted.";
    if (body.seat === player.seat || !round.seats.includes(body.seat)) return "Vote for another player.";
    round.votes[player.seat] = body.seat;
    if (round.seats.every(seat => Object.hasOwn(round.votes, seat))) finishRound(room);
    return;
  }
  return "That action is unavailable right now.";
}

export async function outsiderRequest(request, env, url) {
  const action = url.pathname.split("/").at(-1);
  const lang = url.searchParams.get("lang");
  if (action === "state" ? request.method !== "GET" : request.method !== "POST") return fail("Method not allowed.", 405);
  if (!["create", "join", "state", "answer", "vote"].includes(action) && !hostActions.has(action)) return fail("Not found.", 404);
  let body = {};
  if (request.method === "POST") {
    try {
      const raw = await request.text();
      if (raw.length > 2500) return fail("Invalid request.", 413);
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request.");
    } catch { return fail("Invalid request."); }
  }
  const db = env.DB;
  await prepare(db);
  const now = Date.now();
  if (action === "create") {
    await db.prepare("DELETE FROM outsider_rooms WHERE expires<=?").bind(now).run();
    const host = crypto.randomUUID();
    const room = { host, players: [], phase: "lobby", roundNumber: 0 };
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = crypto.randomUUID().slice(0, 8).toUpperCase();
      const result = await db.prepare("INSERT OR IGNORE INTO outsider_rooms VALUES (?, 0, ?, ?)")
        .bind(code, now + lifetime, JSON.stringify(room)).run();
      if (result.meta.changes) return json({ code, token: host, state: publicState(room, host, lang) });
    }
    return fail("Could not create a room. Try again.", 503);
  }
  const code = (url.searchParams.get("room") || "").toUpperCase();
  if (!/^[0-9A-F]{8}$/.test(code)) return fail("Enter a valid room code.");
  const token = action === "join" ? crypto.randomUUID() : request.headers.get("Authorization")?.replace(/^Bearer /, "");
  let bank;
  for (let attempt = 0; attempt < 15; attempt++) {
    const row = await db.prepare("SELECT revision,state FROM outsider_rooms WHERE code=? AND expires>?").bind(code, now).first();
    if (!row) return fail("Room not found or expired.", 404);
    const room = JSON.parse(row.state);
    if (action === "state") {
      if (room.phase !== "discussion" || room.opensAt > Date.now()) return json({ state: publicState(room, token, lang) });
      room.phase = "voting";
      delete room.opensAt;
    } else {
      if (action === "start" && room.host === token) bank ||= await questionBank(db);
      const message = apply(room, action, token, body, bank);
      if (message) return fail(message, 409);
    }
    const result = await db.prepare("UPDATE outsider_rooms SET revision=revision+1,expires=?,state=? WHERE code=? AND revision=?")
      .bind(now + lifetime, JSON.stringify(room), code, row.revision).run();
    if (result.meta.changes) return json({ ...(action === "join" && { token }), state: publicState(room, token, lang) });
  }
  return fail("The room is busy. Try again.", 503);
}
