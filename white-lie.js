const roundsPerGame = 10;
const revealDuration = 5000;
const roomLifetime = 6 * 60 * 60 * 1000;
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

function reply(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function error(message, status = 400) {
  return reply({ error: message }, status);
}

async function loadQuestionBank(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS white_lie_question_bank (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, questions TEXT NOT NULL)").run();
  const query = db.prepare("SELECT revision, questions FROM white_lie_question_bank WHERE id = 1");
  let row = await query.first();
  if (!row) {
    const defaults = questions.map(([prompt, answer], index) => ({ id: String(index), prompt, answer }));
    await db.prepare("INSERT OR IGNORE INTO white_lie_question_bank VALUES (1, 0, ?)").bind(JSON.stringify(defaults)).run();
    row = await query.first();
  }
  return { revision: row.revision, questions: JSON.parse(row.questions) };
}

export async function whiteLieAdminRequest(request, env) {
  const bank = await loadQuestionBank(env.DB);
  if (request.method === "GET") return reply(bank);
  if (!["POST", "PATCH", "DELETE"].includes(request.method)) return error("Method not allowed.", 405);
  let body;
  try { body = await request.json(); } catch { return error("Invalid request."); }
  if (!body || body.revision !== bank.revision) return error("The question bank changed. Reload it and try again.", 409);
  const index = bank.questions.findIndex(question => question.id === body.id);
  if (request.method !== "POST" && index < 0) return error("Question not found.", 404);
  if (request.method === "DELETE") {
    if (bank.questions.length <= roundsPerGame) return error("Keep at least 10 questions for a full game.", 409);
    bank.questions.splice(index, 1);
  } else {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 240 || !Number.isSafeInteger(body.answer)) {
      return error("Enter a question of up to 240 characters and a whole-number answer.");
    }
    if (bank.questions.some((question, position) => position !== index && question.prompt.toLowerCase() === prompt.toLowerCase())) {
      return error("That question is already in the bank.", 409);
    }
    if (request.method === "POST") {
      if (bank.questions.length >= 500) return error("The question bank can hold up to 500 questions.", 409);
      bank.questions.push({ id: crypto.randomUUID(), prompt, answer: body.answer });
    } else {
      bank.questions[index] = { id: body.id, prompt, answer: body.answer };
    }
  }
  const updated = await env.DB.prepare("UPDATE white_lie_question_bank SET revision = revision + 1, questions = ? WHERE id = 1 AND revision = ?")
    .bind(JSON.stringify(bank.questions), bank.revision).run();
  if (!updated.meta.changes) return error("The question bank changed. Reload it and try again.", 409);
  return reply({ revision: bank.revision + 1, questions: bank.questions });
}

function roundQuestion(round) {
  return typeof round.question === "number" ? questions[round.question] : round.question;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const random = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [shuffled[i], shuffled[random]] = [shuffled[random], shuffled[i]];
  }
  return shuffled;
}

function publicState(room, token) {
  const round = room.round;
  const player = room.players.find(entry => entry.id === token);
  const host = room.host === token;
  const reveal = room.phase === "results" || room.phase === "finished";
  const options = round?.options?.map(option => ({
    id: option.id,
    value: option.value,
    own: Boolean(player && option.authors.includes(token)),
    ...(reveal && {
      correct: option.id === round.correctId,
      authors: option.authors.map(id => room.players.find(entry => entry.id === id).name),
      votes: Object.values(round.votes).filter(id => id === option.id).length
    })
  }));
  return {
    phase: room.phase, host, player: Boolean(player), roundNumber: room.roundNumber,
    roundCount: roundsPerGame, roundId: round?.id, question: round ? roundQuestion(round)[0] : null,
    nextRoundInMs: room.phase === "results" ? Math.max(0, room.nextRoundAt - Date.now()) : null,
    players: room.players.map(entry => ({
      name: entry.name, score: entry.score, me: entry.id === token,
      points: reveal ? (round.points[entry.id] || 0) : 0
    })),
    submitted: round ? Object.keys(round.answers).length : 0,
    voted: round ? Object.keys(round.votes).length : 0,
    answered: Boolean(player && round && Object.hasOwn(round.answers, token)),
    myVote: player && round ? round.votes[token] : null,
    options: options || []
  };
}

function startRound(room) {
  const question = room.deck[room.roundNumber++];
  room.round = { id: crypto.randomUUID(), question, answers: {}, votes: {} };
  room.phase = "answering";
  delete room.nextRoundAt;
}

function applyAction(room, action, token, body, questionBank) {
  const host = token === room.host;
  const player = room.players.find(entry => entry.id === token);
  const round = room.round;
  if (action === "join") {
    if (room.phase !== "lobby") return "This game has already started.";
    if (room.players.length >= 10) return "This room is full (10 players).";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 24) return "Enter a name between 1 and 24 characters.";
    if (room.players.some(entry => entry.name.toLowerCase() === name.toLowerCase())) return "That name is already in use.";
    room.players.push({ id: token, name, score: 0 });
    return;
  }
  if (action === "start") {
    if (!host) return "Only the host can start a round.";
    if (!["lobby", "finished"].includes(room.phase)) return "A game is already in progress.";
    if (room.players.length < 2) return "At least 2 players need to join.";
    room.deck = shuffle(questionBank.questions).slice(0, roundsPerGame).map(({ prompt, answer }) => [prompt, answer]);
    room.roundNumber = 0;
    room.players.forEach(entry => { entry.score = 0; });
    startRound(room);
    return;
  }
  if (!player) return "Join the room to play.";
  if (body.roundNumber !== room.roundNumber || body.roundId !== round?.id) return "This round has moved on.";
  if (action === "answer" && room.phase === "answering") {
    if (Object.hasOwn(round.answers, token)) return "You already submitted an answer.";
    if (typeof body.answer !== "number" || !Number.isSafeInteger(body.answer)) return "Enter a whole number.";
    const correct = roundQuestion(round)[1];
    if (body.answer === correct) return "This is the correct answer. Choose another answer.";
    round.answers[token] = body.answer;
    if (Object.keys(round.answers).length === room.players.length) {
      const options = new Map([[correct, { id: crypto.randomUUID(), value: correct, authors: [] }]]);
      round.correctId = options.get(correct).id;
      for (const [author, value] of Object.entries(round.answers)) {
        if (!options.has(value)) options.set(value, { id: crypto.randomUUID(), value, authors: [] });
        options.get(value).authors.push(author);
      }
      round.options = shuffle(options.values());
      room.phase = "voting";
    }
    return;
  }
  if (action === "vote" && room.phase === "voting") {
    if (Object.hasOwn(round.votes, token)) return "You already voted.";
    const option = round.options.find(entry => entry.id === body.option);
    if (!option || option.authors.includes(token)) return "Choose an answer other than your own.";
    round.votes[token] = option.id;
    if (Object.keys(round.votes).length === room.players.length) {
      round.points = {};
      for (const [voter, id] of Object.entries(round.votes)) {
        const selected = round.options.find(entry => entry.id === id);
        if (id === round.correctId) round.points[voter] = (round.points[voter] || 0) + 5;
        else for (const author of selected.authors) round.points[author] = (round.points[author] || 0) + 3;
      }
      room.players.forEach(entry => { entry.score += round.points[entry.id] || 0; });
      room.phase = room.roundNumber === roundsPerGame ? "finished" : "results";
      if (room.phase === "results") room.nextRoundAt = Date.now() + revealDuration;
    }
    return;
  }
  return "That action is unavailable right now.";
}

export async function whiteLieRequest(request, env, url) {
  if (env.WHITE_LIE_PREVIEW !== "1") return error("Not found.", 404);
  const action = url.pathname.split("/").at(-1);
  const method = request.method;
  if (action === "state" ? method !== "GET" : method !== "POST") return error("Method not allowed.", 405);
  if (!["create", "join", "state", "start", "answer", "vote"].includes(action)) return error("Not found.", 404);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS white_lie_rooms (code TEXT PRIMARY KEY, revision INTEGER NOT NULL, expires INTEGER NOT NULL, state TEXT NOT NULL)").run();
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
    const host = crypto.randomUUID();
    const room = { host, players: [], phase: "lobby", roundNumber: 0 };
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = crypto.randomUUID().slice(0, 8).toUpperCase();
      const result = await env.DB.prepare("INSERT OR IGNORE INTO white_lie_rooms VALUES (?, 0, ?, ?)").bind(code, now + roomLifetime, JSON.stringify(room)).run();
      if (result.meta.changes) return reply({ code, token: host, state: publicState(room, host) });
    }
    return error("Could not create a room. Try again.", 503);
  }
  const code = url.searchParams.get("room")?.toUpperCase() || "";
  if (!/^[0-9A-F]{8}$/.test(code)) return error("Enter a valid room code.");
  const session = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  const token = action === "join" ? crypto.randomUUID() : session;
  const questionBank = action === "start" ? await loadQuestionBank(env.DB) : null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const row = await env.DB.prepare("SELECT revision, state FROM white_lie_rooms WHERE code = ? AND expires > ?").bind(code, now).first();
    if (!row) return error("Room not found or expired.", 404);
    const room = JSON.parse(row.state);
    if (action !== "join" && action !== "state" && (!token || (token !== room.host && !room.players.some(entry => entry.id === token)))) return error("Join the room first.", 403);
    if (action === "state") {
      if (room.phase !== "results" || (room.nextRoundAt && room.nextRoundAt > Date.now())) {
        return reply({ state: publicState(room, token) });
      }
      startRound(room);
    } else {
      const message = applyAction(room, action, token, body, questionBank);
      if (message) return error(message, 409);
    }
    const result = await env.DB.prepare("UPDATE white_lie_rooms SET revision = revision + 1, expires = ?, state = ? WHERE code = ? AND revision = ?").bind(now + roomLifetime, JSON.stringify(room), code, row.revision).run();
    if (result.meta.changes) return reply({ ...(action === "join" && { token }), state: publicState(room, token) });
  }
  return error("The room is busy. Try again.", 503);
}
