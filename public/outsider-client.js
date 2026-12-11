(() => {
  const url = new URL(location.href);
  const ar = url.searchParams.get("lang") === "ar";
  const lang = ar ? "ar" : "en";
  const t = (en, arabic) => ar ? arabic : en;
  const $ = id => document.getElementById(id);
  const game = $("game");
  const notice = $("notice");
  const format = new Intl.NumberFormat(lang, { useGrouping: false });
  const num = value => format.format(value);
  const errors = {
    "Room not found or expired.": "لم نجد الغرفة أو انتهت صلاحيتها.",
    "Enter a valid room code.": "أدخل رمز غرفة صالحًا.",
    "This room is full.": "الغرفة ممتلئة.",
    "This game has already started.": "بدأت اللعبة بالفعل.",
    "That name is already in use.": "هذا الاسم مستخدم بالفعل.",
    "Choose a whole number within the range.": "اختر عددًا صحيحًا ضمن النطاق.",
    "This round has moved on.": "انتهت هذه المرحلة من الجولة.",
    "At least two votes are needed to reveal the round.": "يلزم تصويتان على الأقل لكشف النتيجة.",
    "This game is temporarily unavailable. Please check back later.": "اللعبة غير متاحة مؤقتًا. حاول لاحقًا."
  };
  const entryCode = (url.searchParams.get("join") || "").trim().toUpperCase();
  let code = (url.searchParams.get("room") || entryCode).trim().toUpperCase();
  const key = () => "jalsa-outsider-" + code;
  let token = new URLSearchParams(url.hash.slice(1)).get("resume") || sessionStorage.getItem(key()) || "";
  let state, busy = false, poll, pollRequest, timer, displayed = "", lostConnection = false;
  if (url.hash) {
    url.hash = "";
    history.replaceState(null, "", url);
    if (code && token) sessionStorage.setItem(key(), token);
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = t("ltr", "rtl");
  $("title").textContent = t("The Outsider", "اللاعب الدخيل");
  document.title = $("title").textContent + " · JALSA";
  $("intro").textContent = t("Give a number, defend it, and find the player who picked theirs blind.", "اختر رقمًا ودافع عنه واكتشف من اختار رقمه من دون رؤية السؤال.");
  $("home").href = t("/", "/ar/");
  function languageLink() {
    const link = new URL(location.href);
    link.searchParams.set("lang", t("ar", "en"));
    $("language").href = link.href;
    $("language").textContent = t("العربية", "English");
  }
  languageLink();
  function el(tag, label, className) {
    const node = document.createElement(tag);
    if (label !== undefined) node.textContent = label;
    if (className) node.className = className;
    return node;
  }
  function btn(label, run, primary = false) {
    const button = el("button", label, primary ? "primary" : "");
    button.type = "button";
    button.addEventListener("click", () => run(button));
    return button;
  }
  function link(label, href) {
    const node = el("a", label);
    node.href = href;
    return node;
  }
  function remember(result) {
    code = result.code || code;
    token = result.token;
    sessionStorage.setItem(key(), token);
    history.replaceState(null, "", path({ room: code }));
    languageLink();
  }
  function path(query = {}) {
    return "/outsider?" + new URLSearchParams({ ...query, lang });
  }
  async function api(action, body) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch("/api/outsider/" + action + "?" + new URLSearchParams({ room: code, lang }), {
      method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined,
      headers, signal: AbortSignal.timeout(8000)
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
    return result;
  }
  async function act(action, body = {}, button) {
    if (busy) return;
    busy = true;
    clearTimeout(poll);
    notice.textContent = "";
    if (button) button.disabled = true;
    try {
      if (pollRequest) await pollRequest;
      const result = await api(action, { roundId: state?.roundId, ...body });
      if (result.token) remember(result);
      display(result.state);
    } catch (error) {
      notice.textContent = (ar && errors[error.message]) || (error.status && !ar ? error.message : t("Could not complete that action. Try again.", "تعذّر تنفيذ الإجراء. حاول مجددًا."));
      if (button?.isConnected) button.disabled = false;
    } finally {
      busy = false;
      schedule();
    }
  }
  function schedule() {
    clearTimeout(poll);
    if (!code || !token || busy) return;
    poll = setTimeout(() => {
      pollRequest = api("state").then(result => {
        if (lostConnection) notice.textContent = "";
        lostConnection = false;
        if (!result.state.host && !result.state.player) {
          sessionStorage.removeItem(key());
          token = "";
          clearInterval(timer);
          showEntry();
        } else display(result.state);
      }).catch(error => {
        lostConnection = true;
        notice.textContent = error.status === 404 ? t("This room has expired.", "انتهت صلاحية هذه الغرفة.") :
          error.status === 423 ? t(error.message, errors[error.message]) :
          t("Reconnecting…", "تجري إعادة الاتصال…");
        if (error.status === 404) {
          sessionStorage.removeItem(key());
          token = "";
          clearInterval(timer);
          showEntry();
        }
      }).finally(() => {
        pollRequest = null;
        schedule();
      });
    }, 1150);
  }
  function showEntry() {
    const panel = el("section", undefined, "panel");
    if (!/^[0-9A-F]{8}$/.test(code)) {
      panel.append(el("h2", t("Play with friends", "العب مع أصدقائك")),
        el("p", t("Host a room for 3–10 players. Each person answers and votes on their own phone.", "افتح غرفة لـ٣ إلى ١٠ لاعبين. يجيب كل مشارك ويصوّت من هاتفه.")));
      const controls = el("div", undefined, "controls");
      controls.append(btn(t("Host a game", "استضف لعبة"), button => act("create", {}, button), true),
        link(t("Join by code", "انضم بالرمز"), "/join-game?" + new URLSearchParams({ game: "outsider", lang })));
      panel.append(controls);
    } else {
      panel.append(el("h2", t("Join the room", "انضم إلى الغرفة")));
      const form = el("form");
      const label = el("label", t("Your name", "اسمك"));
      label.htmlFor = "playerName";
      const input = el("input");
      input.id = "playerName";
      input.maxLength = 24;
      input.autocomplete = "nickname";
      input.required = true;
      const button = el("button", t("Join game", "انضم إلى اللعبة"), "primary");
      const controls = el("div", undefined, "controls");
      controls.append(input, button);
      form.append(label, controls);
      form.addEventListener("submit", event => {
        event.preventDefault();
        act("join", { name: input.value }, button);
      });
      panel.append(form);
    }
    game.replaceChildren(panel);
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      notice.textContent = t("Link copied.", "تم نسخ الرابط.");
    } catch {
      const input = el("input");
      input.value = value;
      input.readOnly = true;
      input.setAttribute("aria-label", t("Link to copy", "الرابط للنسخ"));
      notice.replaceChildren(input);
      input.select();
    }
  }
  function roster(players, phase, outsider) {
    const list = el("ul", undefined, "roster");
    for (const player of players) {
      const row = el("li");
      const label = player.name + (player.seat === outsider ? t(" · Outsider", " · الدخيل") : "");
      row.append(el("strong", label));
      if (phase === "lobby" && state.host) {
        row.append(btn(t("Remove", "إزالة"), button => act("remove", { seat: player.seat }, button)));
      } else {
        const number = player.number !== undefined ? num(player.number) + " · " : "";
        const detail = player.points ? t(" (+" + num(player.points) + ")", " (+" + num(player.points) + ")") : "";
        row.append(el("span", number + t(num(player.score) + " pts", num(player.score) + " نقطة") + detail));
      }
      list.append(row);
    }
    return list;
  }
  function lobby(panel) {
    if (state.host) {
      const invite = new URL(path({ join: code }), location.origin).href;
      const info = el("div");
      const roomCode = el("b", code, "code");
      roomCode.dir = "ltr";
      info.append(el("h2", t("Scan to join", "امسح الرمز للانضمام")), roomCode,
        el("p", t(`${state.players.length} of ${state.maxPlayers} players · ${state.minPlayers} to start`, `اللاعبون ${num(state.players.length)} من ${num(state.maxPlayers)} · الحد الأدنى ${num(state.minPlayers)}`), "subtle"));
      const controls = el("div", undefined, "controls");
      const start = btn(t("Start game", "ابدأ اللعبة"), button => act("start", {}, button), true);
      start.disabled = state.players.length < state.minPlayers;
      const open = link(t("Open join link", "افتح رابط الانضمام"), invite);
      open.target = "_blank";
      open.rel = "noopener";
      controls.append(start, btn(t("Copy invite link", "انسخ رابط الدعوة"), () => copy(invite)), open);
      info.append(controls);
      const layout = el("div", undefined, "invitation");
      const qr = el("div", undefined, "qr");
      if (window.QRCode) new window.QRCode(qr, { text: invite, width: 154, height: 154 });
      layout.append(qr, info);
      panel.append(layout);
    } else panel.append(el("h2", t("Waiting for the host", "بانتظار المضيف")));
    panel.append(roster(state.players, "lobby"));
  }
  function answers(panel) {
    const [min, max] = state.range;
    const range = t(`Pick a number from ${num(min)} to ${num(max)}.`, `اختر رقمًا من ${num(min)} إلى ${num(max)}.`);
    if (state.role === "outsider") panel.append(el("div", t("You’re the Outsider. ", "أنت الدخيل. ") + range, "role"));
    else if (state.question) panel.append(el("h2", state.question), el("p", range));
    else panel.append(el("h2", t("Players are choosing numbers", "اللاعبون يختارون أرقامهم")));
    if (state.myAnswer !== undefined) panel.append(el("p", t("You picked ", "اخترت ") + num(state.myAnswer), "role"));
    else if (state.canPlay) {
      if (max - min <= 15) {
        const choices = el("div", undefined, "number-list");
        for (let value = min; value <= max; value++) choices.append(btn(num(value), button => act("answer", { number: value }, button)));
        panel.append(choices);
      } else {
        const form = el("form", undefined, "controls");
        const number = el("input");
        number.inputMode = "numeric";
        number.maxLength = String(max).length;
        number.placeholder = `${num(min)}–${num(max)}`;
        number.required = true;
        number.setAttribute("aria-label", range);
        const submit = el("button", t("Lock in number", "ثبّت الرقم"), "primary");
        form.append(number, submit);
        form.addEventListener("submit", event => {
          event.preventDefault();
          const digits = number.value.trim().replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15));
          act("answer", { number: /^\d+$/.test(digits) ? Number(digits) : null }, submit);
        });
        panel.append(form);
      }
    }
  }
  function updateProgress() {
    const target = $("actor-progress");
    if (target) {
      const voting = state.phase === "voting";
      target.textContent = t(
        `${voting ? state.voted : state.submitted}/${state.participants} ${voting ? "voted" : "answered"}`,
        `${num(voting ? state.voted : state.submitted)}/${num(state.participants)} ${voting ? "صوّتوا" : "أجابوا"}`);
    }
  }
  function display(next) {
    state = next;
    const { phase, players, host, roundId, myAnswer, myVote, outsider } = state;
    const signature = JSON.stringify([phase, roundId, myAnswer, myVote, players.map(p => [p.seat, p.score]), host]);
    if (signature === displayed) { updateProgress(); return; }
    displayed = signature;
    clearInterval(timer);
    const panel = el("section", undefined, "panel");
    if (phase === "lobby") lobby(panel);
    else {
      panel.append(el("p", t(`Round ${state.roundNumber} of ${state.totalRounds}`, `الجولة ${num(state.roundNumber)} من ${num(state.totalRounds)}`), "round"));
      if (phase === "answering") answers(panel);
      if (phase === "answering" || phase === "voting") {
        const progress = el("p", undefined, "subtle");
        progress.id = "actor-progress";
        panel.append(progress);
      }
      if (phase !== "answering") {
        if (state.question) {
          const [min, max] = state.range;
          panel.append(el("h2", state.question), el("p", t(`Answer range ${num(min)}–${num(max)}`, `نطاق الإجابة ${num(min)}–${num(max)}`), "subtle"));
        }
        if (phase === "discussion") {
          panel.append(el("p", t("Defend your number. Who sounds like they guessed?", "دافع عن رقمك. من يبدو أنه يخمّن؟")));
          const clock = el("p", undefined, "countdown");
          const until = performance.now() + state.votingInMs;
          const tick = () => {
            const seconds = num(Math.max(0, Math.ceil((until - performance.now()) / 1000)));
            clock.textContent = t(`Voting opens in ${seconds}s`, `يبدأ التصويت خلال ${seconds} ث`);
          };
          tick();
          timer = setInterval(tick, 250);
          panel.append(clock);
        }
        if (phase === "results" || phase === "finished") {
          const player = players.find(candidate => candidate.seat === outsider);
          panel.append(el("p", state.discarded ? t("Round skipped. No points awarded.", "تم تجاوز الجولة. لم تُمنح نقاط.") :
            t(state.caught ? `${player.name} was the Outsider and was caught.` : `${player.name} was the Outsider and got away.`,
              state.caught ? `اكتشفتم الدخيل: ${player.name}` : `أفلت الدخيل: ${player.name}`), "role"));
        }
        panel.append(roster(phase === "finished" ? [...players].sort((a, b) => b.score - a.score) : players, phase, outsider));
        if (phase === "voting" && state.canPlay && !myVote) {
          panel.append(el("h3", t("Who is the Outsider?", "من اللاعب الدخيل؟")));
          const choices = el("div", undefined, "vote");
          for (const player of players.filter(p => p.participating && p.seat !== state.you)) {
            choices.append(btn(player.name, button => act("vote", { seat: player.seat }, button)));
          }
          panel.append(choices);
        } else if (phase === "voting" && myVote) panel.append(el("p", t("Vote locked in.", "تم تسجيل صوتك.")));
      }
      if (host) {
        const controls = el("div", undefined, "controls");
        if (phase === "discussion") controls.append(btn(t("Open voting", "افتح التصويت"), button => act("vote-now", {}, button), true));
        if (phase === "answering" || phase === "voting") controls.append(btn(t("Continue with responses", "تابع بالإجابات الحالية"), button => {
          if (confirm(t("Continue without players who haven’t responded?", "المتابعة دون اللاعبين الذين لم يردّوا؟"))) act("continue", {}, button);
        }));
        if (phase === "results") controls.append(btn(t("Next round", "الجولة التالية"), button => act("next", {}, button), true));
        if (phase === "finished") controls.append(btn(t("Play again", "العب مجددًا"), button => act("start", {}, button), true));
        if (phase === "finished") controls.append(btn(t("Reopen lobby", "أعد فتح الغرفة"), button => act("reopen", {}, button)));
        panel.append(controls);
      }
    }
    if (code && (state.host || state.player)) panel.append(btn(t("Save rejoin link", "احفظ رابط العودة"),
      () => copy(new URL(path({ room: code }) + "#resume=" + encodeURIComponent(token), location.origin).href)));
    game.replaceChildren(panel);
    updateProgress();
  }
  if (token && code) {
    game.append(el("p", t("Connecting…", "جارٍ الاتصال…"), "panel"));
    schedule();
  } else showEntry();
})();
