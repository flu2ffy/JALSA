const game = document.querySelector("#game");
const message = document.querySelector("#message");
const connection = document.querySelector("#connection");
const params = new URLSearchParams(location.search);
const language = params.get("lang") === "ar" ? "ar" : "en";
const t = window.whiteLieText;
const languageLink = document.querySelector("#language");
document.documentElement.lang = language;
document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
const title = document.querySelector("#game-title");
title.textContent = t(title.textContent);
document.title = title.textContent + " · JALSA";
const intro = document.querySelector("#game-intro");
intro.textContent = t(intro.textContent);
if (language === "ar") {
  title.style.letterSpacing = "normal";
  game.setAttribute("aria-label", "اللعبة");
}
function updateLanguageLink() {
  const alternate = new URL(location.href);
  alternate.searchParams.set("lang", language === "ar" ? "en" : "ar");
  languageLink.href = alternate.href;
  languageLink.lang = language === "ar" ? "en" : "ar";
  languageLink.textContent = language === "ar" ? "English" : "العربية";
}
updateLanguageLink();
const joinCode = params.get("join")?.trim().toUpperCase();
let code = joinCode || params.get("room") || "";
let token = code ? sessionStorage.getItem("white-lie:" + code) : null;
let state;
let busy = false;
let pollInProgress = false;
let revision = 0;
let previous = "";
let ended = false;
let countdownEnds = 0;

function renderCountdown() {
  const countdown = document.querySelector("#round-countdown");
  if (!countdown) return;
  const seconds = Math.max(0, Math.ceil((countdownEnds - performance.now()) / 1000));
  countdown.textContent = seconds ? t("Next round in {seconds}", { seconds }) : t("Starting next round…");
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function button(label, handler, className) {
  const node = element("button", t(label), className);
  node.type = "button";
  node.addEventListener("click", handler);
  return node;
}

function form(parent, label, attributes, submitLabel, handler) {
  const node = element("form");
  const caption = element("label", t(label));
  caption.htmlFor = "response";
  const row = element("div", null, "controls");
  const input = element("input");
  Object.assign(input, { id: "response", required: true, autocomplete: "off", ...attributes });
  const submit = element("button", t(submitLabel));
  node.addEventListener("submit", event => {
    event.preventDefault();
    handler(input.value);
  });
  row.append(input, submit);
  node.append(caption, row);
  parent.append(node);
}

function render() {
  if (ended) return;
  const key = JSON.stringify(state, (name, value) => name === "nextRoundInMs" ? undefined : value);
  if (key === previous) return;
  previous = key;
  const draft = game.querySelector("input");
  const value = draft?.value;
  const focused = draft && document.activeElement === draft;
  game.replaceChildren();

  if (!code) {
    game.append(element("h2", t("Play with 2–10")), button("Host a game", () => send("create")));
    const join = element("div", null, "panel");
    form(join, "Have a room code?", { maxLength: 8, pattern: "[0-9A-Fa-f]{8}" }, "Find room", entered => {
      location.search = new URLSearchParams({ join: entered.toUpperCase(), lang: language });
    });
    game.append(join);
    return;
  }
  if (!state?.host && !state?.player) {
    game.append(element("h2", t("Join {code}", { code })));
    if (state && state.phase !== "lobby") game.append(element("p", t("This game has already started.")));
    else form(game, "Your name", { maxLength: 24 }, "Join game", name => send("join", { name }));
    restoreInput(value, focused);
    return;
  }
  const { phase, host, player, players } = state;
  if (phase === "lobby") {
    if (host) {
      const lobby = element("div", null, "lobby");
      const qr = element("div", null, "qr");
      const info = element("div");
      const link = new URL(location.pathname, location.origin);
      link.searchParams.set("join", code);
      link.searchParams.set("lang", language);
      if (window.QRCode) new QRCode(qr, { text: link.href, width: 164, height: 164 });
      const invite = element("a", t("Open join link"));
      invite.href = link.href;
      invite.target = "_blank";
      invite.rel = "noopener";
      const start = button("Start game", () => send("start"));
      start.disabled = players.length < 2;
      const controls = element("div", null, "controls");
      controls.append(start, invite);
      info.append(element("h2", t("Scan to join")), element("p", code, "room-code"),
        element("p", t("{count} / 10 players · 2 to start", { count: players.length }), "muted"), controls);
      lobby.append(qr, info);
      game.append(lobby);
    } else {
      game.append(element("h2", t("You’re in")), element("p", t("Waiting for the host to start."), "muted"));
    }
    showPlayers(players, false);
    return;
  }

  game.append(element("p", t("Round {current} / {total}", { current: state.roundNumber, total: state.roundCount }), "status"),
    element("h2", state.question));
  if (phase === "answering") {
    game.append(element("p", t("{count} / {total} answers submitted", { count: state.submitted, total: players.length }), "muted"));
    if (player && !state.answered) {
      const word = state.answerType === "word";
      form(game, word ? "Invent a believable word or short phrase" : "Invent a believable whole number",
        { inputMode: word ? "text" : "numeric", maxLength: word ? 60 : 18, dir: "auto" }, "Submit answer",
        answer => sendRound("answer", { answer }));
      restoreInput(value, focused);
    } else if (player) game.append(element("p", t("Answer locked in."), "status"));
    return;
  }

  const reveal = phase === "results" || phase === "finished";
  game.append(element("p", t(reveal ? "The truth is out." : "Defend your answer, then vote for the answer you think is right."), "status"));
  if (!reveal) game.append(element("p", t("{count} / {total} votes in", { count: state.voted, total: players.length }), "muted"));
  const options = element("div", null, "options");
  for (const option of state.options) {
    const classes = "option" + (option.correct ? " correct" : "") + (option.id === state.myVote ? " selected" : "");
    const canVote = player && !reveal;
    const card = canVote ? button("", () => sendRound("vote", { option: option.id }), classes) : element("div", null, classes);
    if (canVote) card.disabled = option.own || Boolean(state.myVote);
    const value = element("strong", option.value);
    value.dir = "auto";
    card.append(value);
    if (reveal) {
      const votes = t(option.votes === 1 ? "{count} vote" : "{count} votes", { count: option.votes });
      card.append(element("small", (option.correct ? t("Correct answer") : option.authors.join(", ")) + " · " + votes));
    } else if (option.own || option.id === state.myVote) {
      card.append(element("small", t(option.own ? "Your answer" : "Your vote")));
    }
    options.append(card);
  }
  game.append(options);
  if (reveal) {
    if (phase === "finished") {
      const best = Math.max(...players.map(entry => entry.score));
      const winners = players.filter(entry => entry.score === best).map(entry => entry.name);
      game.append(element("h2", t(winners.length === 1 ? "{name} wins!" : "Tie: {names}",
        { name: winners[0], names: winners.join(", ") }), "panel"));
    }
    showPlayers([...players].sort((a, b) => b.score - a.score), true);
    if (phase === "results") {
      const timer = element("p", null, "status");
      timer.id = "round-countdown";
      game.append(timer);
      renderCountdown();
    } else if (host) game.append(button("Play again · same room", () => send("start")));
    else game.append(element("p", t("Stay here if the host starts another game."), "muted"));
  }
}

function restoreInput(value, focused) {
  const input = game.querySelector("input");
  if (input && value != null) input.value = value;
  if (input && focused) input.focus();
}

function showPlayers(players, scores) {
  const panel = element("section", null, "panel");
  panel.append(element("h2", t(scores ? "Scores" : "Players")));
  if (!players.length) panel.append(element("p", t("Waiting for players."), "muted"));
  else {
    const list = element("ol");
    for (const player of players) list.append(element("li", player.name + (player.me ? t(" (you)") : "") +
      (scores ? " · " + t("{score} pts (+{points})", { score: player.score, points: player.points }) : "")));
    panel.append(list);
  }
  game.append(panel);
}

function sendRound(action, values) {
  return send(action, { ...values, roundId: state.roundId, roundNumber: state.roundNumber });
}

async function send(action, body = {}) {
  const polling = action === "state";
  if (busy || ended || (polling && pollInProgress)) return;
  const requestRevision = polling ? revision : ++revision;
  if (!polling) {
    busy = true;
    message.textContent = "";
  } else pollInProgress = true;
  try {
    const query = new URLSearchParams({ lang: language });
    if (code) query.set("room", code);
    const endpoint = "/api/white-lie/" + action + "?" + query;
    const response = await fetch(endpoint, {
      method: polling ? "GET" : "POST",
      headers: { ...(token && { Authorization: "Bearer " + token }), ...(!polling && { "Content-Type": "application/json" }) },
      ...(!polling && { body: JSON.stringify(body) })
    });
    const data = await response.json();
    if (requestRevision !== revision) return;
    if (!response.ok) {
      if (polling && response.status === 404) {
        ended = true;
        game.replaceChildren(element("h2", t(data.error)), button("Back to The White Lie", () => { location.search = "?lang=" + language; }));
      }
      throw new Error(data.error);
    }
    if (data.code) {
      code = data.code;
      history.replaceState(null, "", "?" + new URLSearchParams({ room: code, lang: language }));
      updateLanguageLink();
    }
    if (data.token) {
      token = data.token;
      sessionStorage.setItem("white-lie:" + code, token);
    }
    if (state && (state.phase !== data.state.phase || state.roundId !== data.state.roundId)) message.textContent = "";
    state = data.state;
    if (state.phase === "results") countdownEnds = performance.now() + state.nextRoundInMs;
    connection.textContent = "";
    render();
  } catch (error) {
    if (requestRevision === revision) {
      if (polling && !ended) connection.textContent = t("Connection interrupted. Retrying…");
      else if (!polling) message.textContent = t(error.message || "Could not connect. Try again.");
    }
  } finally {
    if (polling) pollInProgress = false;
    else busy = false;
  }
}

render();
if (code) send("state");
setInterval(() => { if (code && !busy && !ended) send("state"); }, 1200);
setInterval(renderCountdown, 150);
