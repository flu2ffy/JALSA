(() => {
  const t = window.whiteLieText;
  const path = "/admin/white-lie/questions";
  const form = document.querySelector("#whiteLieQuestionForm");
  const prompt = document.querySelector("#whiteLiePrompt");
  const promptAr = document.querySelector("#whiteLiePromptAr");
  const type = document.querySelector("#whiteLieAnswerType");
  const answer = document.querySelector("#whiteLieAnswer");
  const answerAr = document.querySelector("#whiteLieAnswerAr");
  const aliases = document.querySelector("#whiteLieAliases");
  const numericLabel = document.querySelector("#whiteLieAnswerLabel");
  const title = document.querySelector("#whiteLieFormTitle");
  const list = document.querySelector("#whiteLieQuestionList");
  const count = document.querySelector("#whiteLieQuestionCount");
  const status = document.querySelector("#whiteLieEditorStatus");
  const clear = document.querySelector("#whiteLieClear");
  const search = document.querySelector("#whiteLieSearch");
  const filter = document.querySelector("#whiteLieFilter");
  const category = document.querySelector("#whiteLieCategory");
  const difficulty = document.querySelector("#whiteLieDifficulty");
  const explanation = document.querySelector("#whiteLieExplanation");
  const explanationAr = document.querySelector("#whiteLieExplanationAr");
  const source = document.querySelector("#whiteLieSource");
  const enabled = document.querySelector("#whiteLieEnabled");
  const preview = document.querySelector("#whiteLiePreviewContent");
  const reports = document.querySelector("#whiteLieReports");
  const panel = document.querySelector("#adminTabWhiteLie");
  const submit = form.querySelector("button[type=submit]");
  let bank;
  let editing;
  let busy = false;
  let message = "";
  const categories = { general: "General knowledge", science: "Science", geography: "Geography", history: "History" };
  const difficulties = { medium: "Medium", hard: "Hard" };
  const reasons = { answer: "Incorrect answer", wording: "Confusing wording or translation", difficulty: "Difficulty mismatch" };

  function setStatus(text, failed = false) {
    message = text;
    status.textContent = t(text);
    status.hidden = !text;
    status.classList.toggle("error", failed);
  }

  function syncForm() {
    const word = type.value === "word";
    title.textContent = t(editing ? "Edit question" : "Add a question");
    numericLabel.textContent = t(word ? "Correct answer (English)" : "Correct answer");
    answer.inputMode = word ? "text" : "numeric";
    answer.maxLength = word ? 60 : 18;
    answerAr.closest("label").hidden = !word;
    answerAr.required = word;
    aliases.closest("label").hidden = !word;
    renderPreview();
  }

  function reset() {
    editing = undefined;
    form.reset();
    syncForm();
  }

  function makeButton(label, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "v17-secondary";
    button.textContent = t(label);
    button.disabled = busy;
    button.addEventListener("click", handler);
    return button;
  }

  function answerLine(question, lang) {
    const value = lang === "ar" ? question.answerAr ?? question.answer : question.answer;
    return value;
  }

  function renderPreview() {
    preview.replaceChildren();
    for (const lang of document.documentElement.lang === "ar" ? ["ar", "en"] : ["en", "ar"]) {
      const arabic = lang === "ar";
      const section = document.createElement("section");
      section.lang = lang;
      section.dir = arabic ? "rtl" : "ltr";
      const label = document.createElement("strong");
      label.textContent = arabic ? "العربية" : "English";
      const question = document.createElement("p");
      question.textContent = (arabic ? promptAr : prompt).value || "—";
      const correct = document.createElement("p");
      correct.textContent = (arabic && type.value === "word" ? answerAr : answer).value || "—";
      const note = document.createElement("p");
      note.textContent = (arabic ? explanationAr : explanation).value;
      section.append(label, question, correct, note);
      preview.append(section);
    }
  }

  function editQuestion(question) {
    editing = question.id;
    prompt.value = question.prompt;
    promptAr.value = question.promptAr || "";
    type.value = typeof question.answer === "string" ? "word" : "number";
    answer.value = question.answer;
    answerAr.value = question.answerAr || "";
    aliases.value = (question.aliases || []).join(", ");
    category.value = question.category || "general";
    difficulty.value = question.difficulty || "medium";
    explanation.value = question.explanation || "";
    explanationAr.value = question.explanationAr || "";
    source.value = question.sourceUrl || "";
    enabled.checked = question.enabled !== false;
    syncForm();
    (document.documentElement.lang === "ar" ? promptAr : prompt).focus();
  }

  function renderReports() {
    reports.replaceChildren();
    const byQuestion = new Map();
    for (const group of bank.reports || []) {
      if (!byQuestion.has(group.questionId)) byQuestion.set(group.questionId, []);
      byQuestion.get(group.questionId).push(group);
    }
    if (!byQuestion.size) reports.textContent = t("No open question reports.");
    for (const [id, groups] of byQuestion) {
      const item = document.createElement("div");
      item.className = "v17-mini-item";
      const first = groups[0];
      const title = document.createElement("strong");
      title.textContent = document.documentElement.lang === "ar" ? first.promptAr || first.prompt : first.prompt;
      item.append(title);
      for (const group of groups) {
        const reason = document.createElement("p");
        reason.className = "v17-muted";
        reason.textContent = t(reasons[group.reason]) + " · " + group.count;
        item.append(reason);
      }
      const actions = document.createElement("div");
      actions.className = "v17-action-row";
      const question = bank.questions.find(question => question.id === id);
      if (question) actions.append(makeButton("Edit", () => editQuestion(question)));
      actions.append(makeButton("Mark reports reviewed", () =>
        save("POST", { action: "reviewReports", id }, "Reports marked reviewed.", false)));
      item.append(actions);
      reports.append(item);
    }
  }

  function render() {
    count.textContent = t("{enabled} of {total} enabled", {
      enabled: bank.questions.filter(question => question.enabled !== false).length, total: bank.questions.length
    });
    list.replaceChildren();
    const query = search.value.trim().toLowerCase();
    const arabic = document.documentElement.lang === "ar";
    const reported = new Set((bank.reports || []).map(report => report.questionId));
    for (const question of bank.questions) {
      if (filter.value === "disabled" && question.enabled !== false ||
          filter.value === "enabled" && question.enabled === false ||
          filter.value === "reported" && !reported.has(question.id)) continue;
      const searchable = [question.prompt, question.promptAr, question.answer, question.answerAr, ...(question.aliases || [])];
      if (!searchable.some(value => String(value ?? "").toLowerCase().includes(query))) continue;
      const item = document.createElement("div");
      item.className = "v17-mini-item";
      const text = document.createElement("div");
      for (const lang of arabic ? ["ar", "en"] : ["en", "ar"]) {
        const line = document.createElement("div");
        line.lang = lang;
        line.dir = lang === "ar" ? "rtl" : "ltr";
        const name = document.createElement("strong");
        name.textContent = lang === "ar" ? question.promptAr || t("No Arabic translation yet") : question.prompt;
        const value = document.createElement("span");
        value.className = "v17-muted";
        value.textContent = " · " + answerLine(question, lang);
        line.append(name, value);
        text.append(line);
      }
      const summary = document.createElement("p");
      summary.className = "v17-muted";
      summary.textContent = [t(categories[question.category || "general"]), t(difficulties[question.difficulty || "medium"]),
        t(question.enabled === false ? "Disabled" : "Enabled"), ...(reported.has(question.id) ? [t("Reported")] : [])].join(" · ");
      text.append(summary);
      const controls = document.createElement("div");
      controls.className = "v17-action-row";
      controls.append(makeButton("Edit", () => editQuestion(question)), makeButton("Delete", () => {
        if (window.confirm(t("Delete this White Lie question?"))) {
          save("DELETE", { id: question.id }, "Question deleted.");
        }
      }));
      item.append(text, controls);
      list.append(item);
    }
    if (!list.children.length) list.textContent = t("No matching questions.");
    renderReports();
  }

  async function load() {
    setStatus("Loading questions…");
    try {
      bank = await v17Request(path, "GET");
      render();
      setStatus("");
    } catch (error) {
      setStatus(error.message, true);
    }
  }

  async function save(method, changes, feedback, resetAfter = true) {
    if (!bank || busy) return;
    busy = true;
    submit.disabled = true;
    setStatus("");
    try {
      bank = await v17Request(path, method, { ...changes, revision: bank.revision });
      if (resetAfter && (method !== "DELETE" || editing === changes.id)) reset();
      setStatus(feedback);
    } catch (error) {
      if (error.status === 409) {
        try { bank = await v17Request(path, "GET"); } catch {}
      }
      setStatus(error.message, true);
    } finally {
      busy = false;
      submit.disabled = false;
      render();
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    save(editing ? "PATCH" : "POST", {
      id: editing, prompt: prompt.value, promptAr: promptAr.value, type: type.value,
      answer: answer.value, answerAr: answerAr.value,
      aliases: aliases.value.split(/[,،]/).map(alias => alias.trim()).filter(Boolean),
      category: category.value, difficulty: difficulty.value, enabled: enabled.checked,
      explanation: explanation.value, explanationAr: explanationAr.value, sourceUrl: source.value
    }, "Question saved.");
  });
  type.addEventListener("change", syncForm);
  form.addEventListener("input", renderPreview);
  clear.addEventListener("click", reset);
  search.addEventListener("input", () => { if (bank) render(); });
  filter.addEventListener("change", () => { if (bank) render(); });
  new MutationObserver(() => { if (!panel.hidden) load(); })
    .observe(panel, { attributes: true, attributeFilter: ["hidden"] });

  function translate() {
    document.querySelectorAll("[data-white-lie-text]").forEach(node => {
      node.textContent = t(node.dataset.whiteLieText);
    });
    search.placeholder = t("Search questions and answers");
    search.setAttribute("aria-label", search.placeholder);
    status.textContent = t(message);
    syncForm();
    if (bank) render();
  }
  new MutationObserver(translate)
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  translate();
})();
