(() => {
  const names = { imposter: "Imposter", insight: "INSIGHT", mafia: "Mafia", "white-lie": "The White Lie", outsider: "The Outsider" };
  const arNames = { imposter: "المحتال", insight: "إنسايت", mafia: "مافيا", "white-lie": "الكذبة البيضاء", outsider: "اللاعب الدخيل" };
  const playerPaths = { imposter: "/imposter-player.html", insight: "/insight.html", mafia: "/mafia-player.html" };
  const translations = {
    "Join by code": "انضم بالرمز", "Room code": "رمز الغرفة", "Copy invite link": "انسخ رابط الدعوة",
    "Link copied.": "تم نسخ الرابط.", "Copy this link": "انسخ هذا الرابط", "Find room": "ابحث عن الغرفة",
    "Game": "اللعبة", "Type the eight-character code shown on the host’s screen.": "أدخل رمز الغرفة المكوّن من ثمانية خانات كما يظهر على شاشة المضيف.",
    "Room not found or expired. Check the game and code.": "لم نجد الغرفة أو انتهت صلاحيتها. تحقق من اللعبة والرمز.",
    "Could not connect. Try again.": "تعذّر الاتصال. حاول مجددًا.",
    "This game is temporarily unavailable. Please check back later.": "هذه اللعبة غير متاحة مؤقتًا. يرجى العودة لاحقًا.",
    "Home": "الرئيسية"
  };
  const ar = () => document.documentElement.lang === "ar";
  const t = key => ar() ? translations[key] || key : key;
  const entry = new URL("/join-game", location.origin);
  let room;
  let initialGame;
  function make(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text || "";
    if (className) node.className = className;
    return node;
  }
  function joinUrl(game, code = "") {
    const url = new URL(entry);
    url.searchParams.set("game", game);
    url.searchParams.set("lang", ar() ? "ar" : "en");
    if (code) url.searchParams.set("code", code);
    return url.href;
  }
  function renderHost() {
    if (!initialGame) return;
    const top = document.querySelector("#partyJoinEntry");
    if (top) {
      const action = make("a", t("Join by code"));
      action.href = joinUrl(initialGame);
      top.replaceChildren(action);
    }
    const panel = document.querySelector("#partyJoinCode");
    if (!panel || !room) return;
    const code = make("strong", room.code, "party-code");
    code.dir = "ltr";
    const label = make("span", t("Room code"));
    const copy = make("button", t("Copy invite link"), "party-copy");
    copy.type = "button";
    const status = make("span");
    status.setAttribute("role", "status");
    copy.addEventListener("click", async () => {
      const url = joinUrl(room.game, room.code);
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = t("Link copied.");
      } catch {
        const field = make("input");
        field.value = url;
        field.readOnly = true;
        field.setAttribute("aria-label", t("Copy this link"));
        status.replaceChildren(field);
        field.focus();
        field.select();
      }
    });
    panel.hidden = false;
    panel.replaceChildren(label, code, copy, status);
  }
  window.setPartyJoinCode = (game, code) => {
    if (!code || !names[game]) return;
    room = { game, code };
    initialGame = game;
    renderHost();
  };
  function init() {
    initialGame = document.querySelector("#partyJoinEntry")?.dataset.game;
    const join = document.querySelector("#partyJoinForm");
    if (join) {
      const params = new URLSearchParams(location.search);
      document.documentElement.lang = params.get("lang") === "ar" ? "ar" : "en";
      document.documentElement.dir = ar() ? "rtl" : "ltr";
      const selector = join.querySelector("select");
      for (const [key, name] of Object.entries(ar() ? arNames : names)) {
        const opt = make("option", name);
        opt.value = key;
        selector.append(opt);
      }
      if (names[params.get("game")]) selector.value = params.get("game");
      const input = join.querySelector("input");
      input.value = (params.get("code") || "").trim().toUpperCase();
      const error = document.querySelector("#partyJoinError");
      const submit = join.querySelector("button");
      document.querySelectorAll("[data-party-text]").forEach(node => { node.textContent = t(node.dataset.partyText); });
      document.title = t("Join by code") + " · JALSA";
      join.addEventListener("submit", async event => {
        event.preventDefault();
        const game = selector.value;
        const code = input.value.trim().toUpperCase();
        const lang = ar() ? "ar" : "en";
        error.textContent = "";
        submit.disabled = true;
        try {
          if (!/^[0-9A-F]{8}$/.test(code)) throw new Error("Room not found or expired. Check the game and code.");
          if (game === "white-lie" || game === "outsider") {
            location.href = "/" + game + "?" + new URLSearchParams({ join: code, lang });
            return;
          }
          const response = await fetch("/api/party-code?" + new URLSearchParams({ game, code }), { signal: AbortSignal.timeout(8000) });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          const invite = new URLSearchParams({ [game === "insight" ? "roomId" : "room"]: result.roomId, key: result.key, lang });
          location.href = playerPaths[game] + "?" + invite;
        } catch (e) {
          error.textContent = t(e.message) === e.message && e instanceof TypeError ? t("Could not connect. Try again.") : t(e.message || "Could not connect. Try again.");
          submit.disabled = false;
        }
      });
    }
    renderHost();
    new MutationObserver(renderHost).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();
