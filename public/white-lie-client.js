const game = document.querySelector("#game");
const message = document.querySelector("#message");
const connection = document.querySelector("#connection");
const recoveryArea = document.querySelector("#recovery-link");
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
game.setAttribute("aria-label", t("Game"));
function updateLanguageLink() {
  const alternate = new URL(location.href);
  alternate.searchParams.set("lang", language === "ar" ? "en" : "ar");
  languageLink.href = alternate.href;
  languageLink.lang = language === "ar" ? "en" : "ar";
  languageLink.textContent = language === "ar" ? "English" : "العربية";
}

const joinCode = params.get("join")?.trim().toUpperCase();
let code = joinCode || params.get("room") || "";
const recovery = new URLSearchParams(location.hash.slice(1)).get("rejoin");
if (recovery !== null) {
  if (code && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(recovery)) {
    sessionStorage.setItem("white-lie:" + code, recovery);
  }
  history.replaceState(null, "", location.pathname + location.search);
}
updateLanguageLink();
let token = code ? sessionStorage.getItem("white-lie:" + code) : null;
let state;
let busy = false;
let pollInProgress = false;
let revision = 0;
let previous = "";
let renderedRound;
let ended = false;
let countdownEnds = 0;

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

function link(label, href) {
  const node = element("a", t(label));
  node.href = href;
  node.target = "_blank";
  node.rel = "noopener noreferrer";
  return node;
}

function dialog(title, description) {
  const node = element("dialog");
  node.append(element("h2", t(title)), element("p", t(description), "muted"));
  node.addEventListener("close", () => node.remove(), { once: true });
  document.body.append(node);
  node.showModal();
  return node;
}

async function copyGameLink(url, isPrivate) {
  if (isPrivate) {
    const pane = dialog("Private rejoin link", "Keep this link to yourself. It restores your seat and score in this room.");
    const field = element("input");
    field.readOnly = true;
    field.dir = "ltr";
    field.setAttribute("aria-label", t("Private rejoin link"));
    field.value = url;
    const tools = element("div", null, "controls");
    const copy = button("Copy private link", () => copyToClipboard());
    const status = element("p", null, "status");
    status.setAttribute("role", "status");
    async function copyToClipboard() {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = t("Link copied.");
      } catch {
        field.focus();
        field.select();
        status.textContent = t("Select and copy the link.");
      }
    }
    tools.append(copy, button("Close", () => pane.close(), "secondary"));
    pane.append(field, tools, status);
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    message.textContent = t("Link copied.");
  } catch {
    const pane = dialog("Invite link", "Select and copy the link.");
    const field = element("input");
    field.readOnly = true;
    field.dir = "ltr";
    field.setAttribute("aria-label", t("Invite link"));
    field.value = url;
    pane.append(field, button("Close", () => pane.close(), "secondary"));
    field.focus();
    field.select();
  }
}

function rejoinButton() {
  return button("Save rejoin link", () => {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("room", code);
    url.searchParams.set("lang", language);
    url.hash = new URLSearchParams({ rejoin: token });
    copyGameLink(url.href, true);
  }, "secondary");
}

function reportQuestion(roundId) {
  const pane = dialog("Report question", "Tell the game editors what needs a review.");
  const form = element("form");
  const label = element("label", t("Reason"));
  const select = element("select");
  for (const [value, text] of [["answer", "Incorrect answer"], ["wording", "Confusing wording or translation"], ["difficulty", "Difficulty mismatch"]]) {
    const option = element("option", t(text));
    option.value = value;
    select.append(option);
  }
  label.append(select);
  const status = element("p");
  status.setAttribute("role", "status");
  const submit = element("button", t("Send report"));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      await request("report", { reason: select.value, roundId });
      status.textContent = t("Question reported.");
    } catch (error) {
      status.textContent = t(error.message);
      if (!status.textContent.includes(t("You already reported this question for this round."))) submit.disabled = false;
    }
  });
  const controls = element("div", null, "controls");
  controls.append(submit, button("Close", () => pane.close(), "secondary"));
  form.append(label, controls, status);
  pane.append(form);
}

function form(parent, label, attributes, submitLabel, handler, numeric = false) {
  const node = element("form");
  const caption = element("label", t(label));
  caption.htmlFor = "response";
  const row = element("div", null, "controls");
  const input = element("input");
  Object.assign(input, { id: "response", required: true, autocomplete: "off", ...attributes });
  row.append(input);
  if (numeric) {
    const minus = button("±", () => {
      const text = input.value.replace(/^[+−-]/, "");
      input.value = /^[-−]/.test(input.value) ? text : "−" + text;
      input.focus();
    }, "secondary number-sign");
    minus.setAttribute("aria-label", t("Toggle minus sign"));
    minus.title = t("Toggle minus sign");
    row.append(minus);
  }
  row.append(element("button", t(submitLabel)));
  node.addEventListener("submit", event => {
    event.preventDefault();
    handler(input.value);
  });
  node.append(caption, row);
  parent.append(node);
}

function packProgress() {
  const { phase, submitted, eligible, voted } = state;
  return phase === "answering" ? t("{count} / {total} answers submitted", { count: submitted, total: eligible }) :
    t("{count} / {total} votes in", { count: voted, total: eligible });
}

function progress() {
  const line = element("p", packProgress(), "muted");
  line.id = "round-progress";
  return line;
}

function renderCountdown() {
  const countdown = document.querySelector("#round-countdown");
  if (!countdown) return;
  const seconds = Math.max(0, Math.ceil((countdownEnds - performance.now()) / 1000));
  const phrase = state.phase === "discussion" ? (seconds ? "Voting opens in {seconds}" : "Opening voting…") :
    seconds ? "Next round in {seconds}" : "Starting next round…";
  countdown.textContent = t(phrase, { seconds });
}

function countdown(parent) {
  const timer = element("p", null, "status");
  timer.id = "round-countdown";
  parent.append(timer);
  renderCountdown();
}

function showPlayers(players, withScores = false) {
  const panel = element("section", null, "panel");
  panel.append(element("h2", t(withScores ? "Scores" : "Players")));
  if (!players.length) {
    panel.append(element("p", t("Waiting for players."), "muted"));
  } else {
    const list = element("ol", null, "roster");
    for (const player of players) {
      const item = element("li");
      const text = player.name + (player.me ? t(" (you)") : "") +
        (withScores ? " · " + t("{score} pts (+{points})", { score: player.score, points: player.points }) : "");
      item.append(element("span", text));
      if (state.host && !withScores) {
        const presence = player.connected ? "Connected" : "Disconnected";
        const info = t(presence) + (player.waiting ? " · " + t("Waiting for response") : "");
        item.append(element("small", info, "muted"));
        const remove = button("Remove player", () => {
          if (window.confirm(t("Remove {name} from this room?", { name: player.name }))) send("remove", { name: player.name });
        }, "secondary compact");
        remove.setAttribute("aria-label", t("Remove {name} from this room?", { name: player.name }));
        item.append(remove);
      }
      list.append(item);
    }
    panel.append(list);
  }
  game.append(panel);
}

function hostControls(showRoster = false) {
  const controls = element("div", null, "controls host-controls");
  if (["answering", "voting"].includes(state.phase)) {
    controls.append(button("Continue without missing players", () => {
      if (window.confirm(t("Skip players who haven’t responded this round?"))) sendRound("continue");
    }, "secondary"));
  }
  if (state.phase === "discussion") controls.append(button("Open voting", () => sendRound("openVoting")));
  if (!["lobby", "finished"].includes(state.phase)) {
    controls.append(button("Reopen lobby", () => {
      if (state.phase === "paused" || window.confirm(t("End this game and reopen the same lobby?"))) send("reopen");
    }, "secondary"));
  }
  if (controls.children.length) game.append(controls);
  if (showRoster) showPlayers(state.players);
}

function roomLanguageText() {
  return t("Room answer language") + " · " + t(state.language === "ar" ? "Arabic" : "English");
}

function renderLobby() {
  const { host, players } = state;
  if (host) {
    const lobby = element("div", null, "lobby");
    const qr = element("div", null, "qr");
    const info = element("div");
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("join", code);
    url.searchParams.set("lang", state.language);
    if (window.QRCode) new QRCode(qr, { text: url.href, width: 164, height: 164 });
    const start = button("Start game", () => send("start"));
    start.disabled = players.length < 2;
    const selector = element("select");
    selector.id = "room-language";
    for (const [id, name] of [["en", "English"], ["ar", "Arabic"]]) {
      const option = element("option", t(name));
      option.value = id;
      selector.append(option);
    }
    selector.value = state.language;
    selector.addEventListener("change", () => send("language", { language: selector.value }));
    const label = element("label", t("Room answer language"));
    label.htmlFor = selector.id;
    const controls = element("div", null, "controls");
    controls.append(start, button("Copy invite link", () => copyGameLink(url.href, false), "secondary"), link("Open join link", url.href));
    info.append(element("h2", t("Scan to join")), element("p", code, "room-code"),
      element("p", t("{count} / 10 players · 2 to start", { count: players.length }), "muted"), label, selector, controls);
    lobby.append(qr, info);
    game.append(lobby);
    hostControls();
  } else {
    game.append(element("h2", t("You’re in")), element("p", t("Waiting for the host to start."), "muted"),
      element("p", roomLanguageText()));
  }
  showPlayers(players);
}

function renderOptions(reveal) {
  const options = element("div", null, "options");
  const ordered = reveal ? [...state.options].sort((a, b) => Number(b.correct) - Number(a.correct)) : state.options;
  for (const option of ordered) {
    const classes = "option" + (option.correct ? " correct" : "") + (option.id === state.myVote ? " selected" : "");
    const canVote = state.canPlay && state.phase === "voting";
    const card = canVote ? button("", () => sendRound("vote", { option: option.id }), classes) : element("div", null, classes);
    if (canVote) card.disabled = option.own || Boolean(state.myVote);
    const value = element("strong", option.value);
    value.dir = "auto";
    card.append(value);
    if (reveal) {
      card.classList.add("result-option");
      if (option.correct) card.prepend(element("small", t("Correct answer"), "result-kind"));
      else card.append(element("p", t("Submitted by {names}", { names: option.authors.join(", ") }), "result-author"));
      const picked = element("div", null, "result-picks");
      picked.append(element("small", t("Picked by")));
      const chips = element("div", null, "result-voters");
      for (const name of option.voters || []) {
        const chip = element("span", option.correct ? t("{name} +5 pts", { name }) : name);
        chip.dir = "auto";
        chips.append(chip);
      }
      if (!chips.childElementCount) chips.append(element("span", t("Nobody")));
      picked.append(chips);
      card.append(picked);
      if (!option.correct && option.voters?.length) {
        card.append(element("small", t("+{points} pts per author", { points: option.voters.length * 3 })));
      }
      if (option.id === state.myVote) card.append(element("small", t("Your vote"), "result-kind"));
    } else if (option.own || option.id === state.myVote) {
      card.append(element("small", t(option.own ? "Your answer" : "Your vote")));
    }
    options.append(card);
  }
  game.append(options);
}

function renderReveal() {
  const { phase, players, discarded } = state;
  const summary = element("section", null, "reveal-summary");
  if (phase === "results") countdown(summary);
  if (discarded) {
    summary.append(element("h2", t("Round replaced")), element("p", t("There weren’t enough distinct answers or active players to score this round.")));
    game.append(summary);
    if (state.host) hostControls();
    return;
  }
  const correct = state.options.find(option => option.correct);
  const me = players.find(player => player.me);
  if (correct) {
    const answer = element("strong", correct.value);
    answer.dir = "auto";
    summary.append(element("p", t("Correct answer"), "muted"), answer);
  }
  if (me) summary.append(element("p", t("{score} pts (+{points})", { score: me.score, points: me.points }), "status"));
  if (state.explanation) summary.append(element("p", state.explanation));
  if (state.sourceUrl || state.host || state.player) {
    const tools = element("div", null, "controls");
    if (state.sourceUrl) tools.append(link("Source", state.sourceUrl));
    if (state.host || state.player) tools.append(button("Report question", () => reportQuestion(state.roundId), "secondary compact"));
    summary.append(tools);
  }
  game.append(summary);
  if (state.question) game.append(element("p", state.question, "muted question-recap"));
  renderOptions(true);
  if (phase === "finished") {
    const best = Math.max(...players.map(entry => entry.score));
    const winners = players.filter(entry => entry.score === best).map(entry => entry.name);
    if (winners.length) game.append(element("h2", t(winners.length === 1 ? "{name} wins!" : "Tie: {names}",
      { name: winners[0], names: winners.join(", ") }), "panel"));
    renderMatchRecap(players);
    if (state.host) {
      const controls = element("div", null, "controls host-controls");
      controls.append(button("Play again · same room", () => send("start")),
        button("Reopen lobby", () => send("reopen"), "secondary"));
      game.append(controls);
    }
  }
  if (!state.host) showPlayers([...players].sort((a, b) => b.score - a.score), true);
}

function renderMatchRecap(players) {
  const ranked = players.filter(player => player.matchStats).sort((a, b) => b.score - a.score);
  if (!ranked.length) return;
  const section = element("section", null, "match-recap");
  section.append(element("h2", t("Match recap")));
  const grid = element("div", null, "match-grid");
  const counters = [
    ["correct", "Correct guesses", "◆"], ["peopleFooled", "Players you fooled", "✦"],
    ["fooled", "Votes your bluffs earned", "●"], ["bluffsPicked", "Other players’ bluffs you picked", "↗"]
  ];
  for (const player of ranked) {
    const card = element("article", null, "match-card" + (player.me ? " match-you" : ""));
    const heading = element("div", null, "match-heading");
    heading.append(element("h3", player.name + (player.me ? t(" (you)") : "")), element("strong", t("{score} pts", { score: player.score })));
    card.append(heading);
    const stats = element("dl", null, "match-stats");
    for (const [key, label, mark] of counters) {
      const entry = element("div", null, "match-stat");
      const symbol = element("span", mark); symbol.setAttribute("aria-hidden", "true");
      const number = new Intl.NumberFormat(language).format(player.matchStats[key]);
      entry.append(element("dt", t(label)), element("dd", number), symbol);
      stats.append(entry);
    }
    card.append(stats);
    grid.append(card);
  }
  section.append(grid);
  game.append(section);
}

function hostLeaderboard() {
  const panel = element("aside", null, "host-leaderboard");
  panel.setAttribute("aria-label", t("Leaderboard"));
  panel.append(element("strong", t("Leaderboard")));
  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  const list = element("ul", null, "host-ranking");
  let rank = 0, previousScore;
  for (const [index, player] of sorted.entries()) {
    if (player.score !== previousScore) rank = index + 1;
    previousScore = player.score;
    const entry = element("li", null, rank === 1 ? "leader" : "");
    entry.append(element("bdi", `#${rank} ${player.name}`),
      element("strong", t("{score} pts", { score: player.score })));
    if (player.points) entry.append(element("span", "+" + player.points, "round-gain"));
    list.append(entry);
  }
  panel.append(list);
  game.append(panel);
}

function render() {
  if (ended) return;
  const key = JSON.stringify(state, (name, value) => ["nextRoundInMs", "votingInMs"].includes(name) ? undefined : value);
  if (key === previous) return;
  previous = key;
  if ((state?.host || state?.player) && !recoveryArea.firstChild) recoveryArea.append(rejoinButton());
  else if (!state?.host && !state?.player) recoveryArea.replaceChildren();
  if (state?.phase === "answering" && state.canPlay && !state.host && !state.answered &&
      renderedRound === state.roundId && game.querySelector("#response") && game.querySelector("#round-progress")) {
    game.querySelector("#round-progress").textContent = packProgress();
    return;
  }
  document.body.dataset.phase = (state?.host || state?.player) ? state.phase : "entry";
  renderedRound = state?.roundId;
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
    else {
      if (state) game.append(element("p", roomLanguageText(), "muted"));
      form(game, "Your name", { maxLength: 24 }, "Join game", name => send("join", { name }));
    }
    return;
  }
  if (state.phase === "lobby") return renderLobby();
  if (state.host) hostLeaderboard();
  if (state.phase === "paused") {
    game.append(element("h2", t("Game paused")), element("p", t(state.pauseReason === "questions" ?
      "No unused replacement question remains. Reopen the lobby to start again." :
      "At least two active players are needed. Rejoin or reopen the lobby.")));
    if (state.host) {
      if (state.pauseReason === "players") game.append(button("Resume game", () => sendRound("resume")));
      hostControls(true);
    }
    return;
  }

  const roundText = t("Round {current} / {total}", { current: state.roundNumber, total: state.roundCount });
  game.append(element("p", roundText, "status"));
  if (["results", "finished"].includes(state.phase)) return renderReveal();
  game.append(element("h2", state.question));
  if (state.phase === "answering") {
    game.append(progress());
    if (state.canPlay && !state.answered) {
      const word = state.answerType === "word";
      if (word) game.append(element("p", roomLanguageText(), "muted"));
      form(game, word ? "Invent a believable word or short phrase" : "Invent a believable whole number",
        { inputMode: word ? "text" : "numeric", maxLength: word ? 60 : 24, dir: "auto" }, "Submit answer",
        answer => sendRound("answer", { answer }), !word);
    } else if (state.answered) game.append(element("p", t("Answer locked in."), "status"));
    else if (state.player) game.append(element("p", t("You are sitting out this round."), "status"));
    if (state.host) hostControls(true);
    return;
  }
  if (state.phase === "discussion") {
    game.append(element("p", t("Defend your answer. Voting opens soon."), "status"));
    countdown(game);
  } else {
    game.append(element("p", t("Vote for the answer you think is right."), "status"), progress());
    if (state.player && !state.canPlay) game.append(element("p", t("You are sitting out this round."), "status"));
  }
  renderOptions(false);
  if (state.host) hostControls(true);
}

function sendRound(action, values = {}) {
  return send(action, { ...values, roundId: state.roundId, roundNumber: state.roundNumber });
}

async function request(action, body) {
  const query = new URLSearchParams({ lang: language });
  if (code) query.set("room", code);
  const response = await fetch("/api/white-lie/" + action + "?" + query, {
    method: action === "state" ? "GET" : "POST",
    headers: { ...(token && { Authorization: "Bearer " + token }), ...(body && { "Content-Type": "application/json" }) },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(8000)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "Could not connect. Try again.");
    error.status = response.status;
    throw error;
  }
  return result;
}

async function send(action, body = {}) {
  const polling = action === "state";
  if (busy || ended || (polling && pollInProgress)) return;
  const requestRevision = polling ? revision : ++revision;
  if (!polling) {
    busy = true;
    message.textContent = "";
    game.setAttribute("aria-busy", "true");
  } else pollInProgress = true;
  try {
    const data = await request(action, polling ? undefined : body);
    if (requestRevision !== revision) return;
    if (data.code) {
      code = data.code;
      history.replaceState(null, "", "?" + new URLSearchParams({ room: code, lang: language }));
      updateLanguageLink();
    }
    if (data.token) {
      token = data.token;
      sessionStorage.setItem("white-lie:" + code, token);
    } else if (token && !data.state.host && !data.state.player) {
      sessionStorage.removeItem("white-lie:" + code);
      token = null;
    }
    if (state && (state.phase !== data.state.phase || state.roundId !== data.state.roundId)) message.textContent = "";
    state = data.state;
    if (state.phase === "results" || state.phase === "discussion") countdownEnds =
      performance.now() + (state.nextRoundInMs ?? state.votingInMs);
    connection.textContent = "";
    render();
  } catch (error) {
    if (requestRevision !== revision) return;
    if (polling && error.status === 404) {
      ended = true;
      recoveryArea.replaceChildren();
      game.replaceChildren(element("h2", t(error.message)), button("Back to The White Lie", () => { location.search = "?lang=" + language; }));
    } else if (polling && error.status === 423) {
      previous = "";
      game.replaceChildren(element("h2", t(error.message)));
    } else if (polling) connection.textContent = t("Connection interrupted. Retrying…");
    else message.textContent = t(error.status ? error.message : "Could not connect. Try again.");
  } finally {
    if (polling) pollInProgress = false;
    else {
      busy = false;
      game.removeAttribute("aria-busy");
    }
  }
}

render();
if (code) send("state");
setInterval(() => { if (code && !busy && !ended) send("state"); }, 1200);
setInterval(renderCountdown, 150);
