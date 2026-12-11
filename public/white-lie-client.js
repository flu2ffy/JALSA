const game = document.querySelector("#game");
const message = document.querySelector("#message");
const connection = document.querySelector("#connection");
const params = new URLSearchParams(location.search);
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
  countdown.textContent = seconds ? "Next round in " + seconds : "Starting next round…";
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function button(label, handler, className) {
  const node = element("button", label, className);
  node.type = "button";
  node.addEventListener("click", handler);
  return node;
}

function form(parent, label, attributes, submitLabel, handler) {
  const node = element("form");
  const caption = element("label", label);
  caption.htmlFor = "response";
  const row = element("div", null, "controls");
  const input = element("input");
  Object.assign(input, { id: "response", required: true, autocomplete: "off", ...attributes });
  const submit = element("button", submitLabel);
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
    game.append(element("h2", "Play with 2–10"), button("Host a game", () => send("create")));
    const join = element("div", null, "panel");
    form(join, "Have a room code?", { maxLength: 8, pattern: "[0-9A-Fa-f]{8}" }, "Find room", entered => {
      location.search = "?join=" + entered.toUpperCase();
    });
    game.append(join);
    return;
  }
  if (!state?.host && !state?.player) {
    game.append(element("h2", "Join " + code));
    if (state && state.phase !== "lobby") game.append(element("p", "This game has already started."));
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
      if (window.QRCode) new QRCode(qr, { text: link.href, width: 164, height: 164 });
      const invite = element("a", "Open join link");
      invite.href = link.href;
      invite.target = "_blank";
      invite.rel = "noopener";
      const start = button("Start game", () => send("start"));
      start.disabled = players.length < 2;
      const controls = element("div", null, "controls");
      controls.append(start, invite);
      info.append(element("h2", "Scan to join"), element("p", code, "room-code"),
        element("p", players.length + " / 10 players · 2 to start", "muted"), controls);
      lobby.append(qr, info);
      game.append(lobby);
    } else {
      game.append(element("h2", "You’re in"), element("p", "Waiting for the host to start.", "muted"));
    }
    showPlayers(players, false);
    return;
  }

  game.append(element("p", "Round " + state.roundNumber + " / " + state.roundCount, "status"),
    element("h2", state.question));
  if (phase === "answering") {
    game.append(element("p", state.submitted + " / " + players.length + " answers submitted", "muted"));
    if (player && !state.answered) {
      form(game, "Invent a believable whole number", { inputMode: "numeric", pattern: "-?[0-9]+" }, "Submit answer",
        answer => sendRound("answer", { answer: Number(answer) }));
      restoreInput(value, focused);
    } else if (player) game.append(element("p", "Answer locked in.", "status"));
    return;
  }

  const reveal = phase === "results" || phase === "finished";
  game.append(element("p", reveal ? "The truth is out." : "Defend your answer, then vote for the number you think is right.", "status"));
  if (!reveal) game.append(element("p", state.voted + " / " + players.length + " votes in", "muted"));
  const options = element("div", null, "options");
  for (const option of state.options) {
    const classes = "option" + (option.correct ? " correct" : "") + (option.id === state.myVote ? " selected" : "");
    const canVote = player && !reveal;
    const card = canVote ? button("", () => sendRound("vote", { option: option.id }), classes) : element("div", null, classes);
    if (canVote) card.disabled = option.own || Boolean(state.myVote);
    card.append(element("strong", option.value));
    if (reveal) {
      const votes = option.votes + (option.votes === 1 ? " vote" : " votes");
      card.append(element("small", (option.correct ? "Correct answer" : option.authors.join(", ")) + " · " + votes));
    } else if (option.own || option.id === state.myVote) {
      card.append(element("small", option.own ? "Your answer" : "Your vote"));
    }
    options.append(card);
  }
  game.append(options);
  if (reveal) {
    if (phase === "finished") {
      const best = Math.max(...players.map(entry => entry.score));
      const winners = players.filter(entry => entry.score === best).map(entry => entry.name);
      game.append(element("h2", winners.join(", ") + (winners.length === 1 ? " wins!" : " tie!"), "panel"));
    }
    showPlayers([...players].sort((a, b) => b.score - a.score), true);
    if (phase === "results") {
      const timer = element("p", null, "status");
      timer.id = "round-countdown";
      game.append(timer);
      renderCountdown();
    } else if (host) game.append(button("Play again · same room", () => send("start")));
    else game.append(element("p", "Stay here if the host starts another game.", "muted"));
  }
}

function restoreInput(value, focused) {
  const input = game.querySelector("input");
  if (input && value != null) input.value = value;
  if (input && focused) input.focus();
}

function showPlayers(players, scores) {
  const panel = element("section", null, "panel");
  panel.append(element("h2", scores ? "Scores" : "Players"));
  if (!players.length) panel.append(element("p", "Waiting for players.", "muted"));
  else {
    const list = element("ol");
    for (const player of players) list.append(element("li", player.name + (player.me ? " (you)" : "") +
      (scores ? " · " + player.score + " pts (+" + player.points + ")" : "")));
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
    const endpoint = "/api/white-lie/" + action + (code ? "?room=" + encodeURIComponent(code) : "");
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
        game.replaceChildren(element("h2", data.error), button("Back to The White Lie", () => { location.search = ""; }));
      }
      throw new Error(data.error);
    }
    if (data.code) {
      code = data.code;
      history.replaceState(null, "", "?room=" + code);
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
      if (polling && !ended) connection.textContent = "Connection interrupted. Retrying…";
      else if (!polling) message.textContent = error.message || "Could not connect. Try again.";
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
