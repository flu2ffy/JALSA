(() => {
  const path = "/admin/white-lie/questions";
  const form = document.querySelector("#whiteLieQuestionForm");
  const prompt = document.querySelector("#whiteLiePrompt");
  const answer = document.querySelector("#whiteLieAnswer");
  const title = document.querySelector("#whiteLieFormTitle");
  const list = document.querySelector("#whiteLieQuestionList");
  const count = document.querySelector("#whiteLieQuestionCount");
  const status = document.querySelector("#whiteLieEditorStatus");
  const clear = document.querySelector("#whiteLieClear");
  const search = document.querySelector("#whiteLieSearch");
  const panel = document.querySelector("#adminTabWhiteLie");
  let bank;
  let editing;
  let busy = false;

  function setStatus(message, failed = false) {
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle("error", failed);
  }

  function reset() {
    editing = undefined;
    form.reset();
    title.textContent = "Add a question";
  }

  function makeButton(label, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "v17-secondary";
    button.textContent = label;
    button.disabled = busy;
    button.addEventListener("click", handler);
    return button;
  }

  function render() {
    count.textContent = bank.questions.length;
    list.replaceChildren();
    const query = search.value.trim().toLowerCase();
    for (const question of bank.questions) {
      if (!question.prompt.toLowerCase().includes(query) && !String(question.answer).includes(query)) continue;
      const item = document.createElement("div");
      item.className = "v17-mini-item";
      const text = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = question.prompt;
      const value = document.createElement("p");
      value.className = "v17-muted";
      value.textContent = "Correct answer: " + question.answer;
      text.append(name, value);
      const controls = document.createElement("div");
      controls.className = "v17-action-row";
      controls.append(makeButton("Edit", () => {
        editing = question.id;
        prompt.value = question.prompt;
        answer.value = question.answer;
        title.textContent = "Edit question";
        prompt.focus();
      }), makeButton("Delete", () => {
        if (window.confirm("Delete this White Lie question?")) save("DELETE", { id: question.id }, "Question deleted.");
      }));
      item.append(text, controls);
      list.append(item);
    }
    if (!list.children.length) list.textContent = "No matching questions.";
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

  async function save(method, changes, message) {
    if (!bank || busy) return;
    busy = true;
    form.querySelector("button[type=submit]").disabled = true;
    setStatus("");
    try {
      bank = await v17Request(path, method, { ...changes, revision: bank.revision });
      if (method !== "DELETE" || editing === changes.id) reset();
      setStatus(message);
    } catch (error) {
      if (error.status === 409) {
        try { bank = await v17Request(path, "GET"); } catch {}
      }
      setStatus(error.message, true);
    } finally {
      busy = false;
      form.querySelector("button[type=submit]").disabled = false;
      render();
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!answer.value || !Number.isSafeInteger(answer.valueAsNumber)) return;
    save(editing ? "PATCH" : "POST", { id: editing, prompt: prompt.value, answer: answer.valueAsNumber }, "Question saved.");
  });
  clear.addEventListener("click", reset);
  search.addEventListener("input", () => { if (bank) render(); });
  new MutationObserver(() => {
    if (!panel.hidden) load();
  }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
})();
