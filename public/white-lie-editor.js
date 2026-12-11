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
  const panel = document.querySelector("#adminTabWhiteLie");
  const submit = form.querySelector("button[type=submit]");
  let bank;
  let editing;
  let busy = false;
  let message = "";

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

  function render() {
    count.textContent = bank.questions.length;
    list.replaceChildren();
    const query = search.value.trim().toLowerCase();
    const arabic = document.documentElement.lang === "ar";
    for (const question of bank.questions) {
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
      const controls = document.createElement("div");
      controls.className = "v17-action-row";
      controls.append(makeButton("Edit", () => {
        editing = question.id;
        prompt.value = question.prompt;
        promptAr.value = question.promptAr || "";
        type.value = typeof question.answer === "string" ? "word" : "number";
        answer.value = question.answer;
        answerAr.value = question.answerAr || "";
        aliases.value = (question.aliases || []).join(", ");
        syncForm();
        (arabic ? promptAr : prompt).focus();
      }), makeButton("Delete", () => {
        if (window.confirm(t("Delete this White Lie question?"))) {
          save("DELETE", { id: question.id }, "Question deleted.");
        }
      }));
      item.append(text, controls);
      list.append(item);
    }
    if (!list.children.length) list.textContent = t("No matching questions.");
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

  async function save(method, changes, feedback) {
    if (!bank || busy) return;
    busy = true;
    submit.disabled = true;
    setStatus("");
    try {
      bank = await v17Request(path, method, { ...changes, revision: bank.revision });
      if (method !== "DELETE" || editing === changes.id) reset();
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
      aliases: aliases.value.split(/[,،]/).map(alias => alias.trim()).filter(Boolean)
    }, "Question saved.");
  });
  type.addEventListener("change", syncForm);
  clear.addEventListener("click", reset);
  search.addEventListener("input", () => { if (bank) render(); });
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
