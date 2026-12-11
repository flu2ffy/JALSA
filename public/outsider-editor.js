(() => {
  const tab = document.getElementById("adminTabOutsider");
  const play = document.getElementById("outsiderPlay");
  const ar = () => document.documentElement.lang === "ar";
  const t = (en, arabic) => ar() ? arabic : en;
  const name = () => t("The Outsider", "اللاعب الدخيل");
  const categories = {
    everyday: ["Everyday", "الحياة اليومية"], ratings: ["Ratings", "التقييمات"],
    minutes: ["Minutes", "الدقائق"], chance: ["Chance", "الاحتمالات"]
  };
  const endpoint = "/admin/outsider/questions";
  let questions = [], edited, search = "", filter = "", page = 0, loading = false;
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(label, action, primary = false) {
    const control = el("button", label, primary ? "primary" : "");
    control.type = "button";
    control.addEventListener("click", () => action(control));
    return control;
  }
  play?.addEventListener("click", async () => {
    if (typeof v17IsGameEnabled === "function" && !(await v17IsGameEnabled("outsider"))) return;
    location.href = "/outsider?lang=" + t("en", "ar");
  });
  if (!tab) return;
  const status = el("p");
  status.setAttribute("role", "status");
  const categoryLabel = key => t(...(categories[key] || categories.everyday));
  function select(values, value) {
    const input = el("select");
    for (const [key, label] of values) {
      const option = el("option", label);
      option.value = key;
      input.append(option);
    }
    input.value = value;
    return input;
  }
  const categoryOptions = () => Object.keys(categories).map(key => [key, categoryLabel(key)]);
  function labeled(label, input) {
    const field = el("label");
    field.append(el("span", label), input);
    return field;
  }
  function form() {
    const entry = edited || { prompt: "", promptAr: "", min: 0, max: 15, category: "everyday", enabled: true };
    const box = el("form", undefined, "price-duel-admin-form");
    const fields = el("div", undefined, "outsider-fields");
    const english = el("textarea");
    const arabic = el("textarea");
    for (const input of [english, arabic]) {
      input.required = true;
      input.rows = 2;
      input.maxLength = 220;
    }
    english.lang = "en";
    english.dir = "ltr";
    english.value = entry.prompt;
    arabic.lang = "ar";
    arabic.dir = "rtl";
    arabic.value = entry.promptAr;
    const min = el("input"), max = el("input");
    for (const [input, value] of [[min, entry.min], [max, entry.max]]) {
      input.type = "number";
      input.min = "0";
      input.max = "99999";
      input.required = true;
      input.value = value;
    }
    const category = select(categoryOptions(), entry.category);
    const enabled = el("input");
    enabled.type = "checkbox";
    enabled.checked = entry.enabled;
    fields.append(labeled(t("Question in English", "السؤال بالإنجليزية"), english),
      labeled(t("Question in Arabic", "السؤال بالعربية"), arabic),
      labeled(t("Minimum", "أقل رقم"), min), labeled(t("Maximum", "أعلى رقم"), max),
      labeled(t("Category", "التصنيف"), category), labeled(t("Enabled", "مفعّل"), enabled));
    const submit = el("button", edited ? t("Save changes", "احفظ التعديلات") : t("Add question", "أضف سؤالًا"), "primary");
    box.append(el("h4", edited ? t("Edit question", "تعديل السؤال") : t("New question", "سؤال جديد")), fields, submit);
    if (edited) box.append(button(t("Cancel", "إلغاء"), () => { edited = null; render(); }));
    box.addEventListener("submit", async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const { question } = await v17Request(endpoint, edited ? "PATCH" : "POST", {
          id: entry.id, revision: entry.revision, prompt: english.value.trim(), promptAr: arabic.value.trim(),
          min: min.valueAsNumber, max: max.valueAsNumber, category: category.value, enabled: enabled.checked
        });
        questions = edited ? questions.map(item => item.id === question.id ? question : item) : [question, ...questions];
        edited = null;
        render();
        status.textContent = t("Question saved.", "تم حفظ السؤال.");
      } catch (error) { showError(error); }
      finally { submit.disabled = false; }
    });
    return box;
  }
  const errorText = {
    "Enter both questions and a range from 0 to 99,999 with at least two choices.": "أدخل السؤال باللغتين وحدد نطاقًا من ٠ إلى ٩٩٬٩٩٩ يضم رقمين على الأقل.",
    "That question is already in the bank.": "هذا السؤال موجود بالفعل.",
    "Keep at least five questions enabled.": "أبقِ خمسة أسئلة مفعّلة على الأقل.",
    "Someone changed this question. Reload it and try again.": "عدّل شخص آخر هذا السؤال. أعد تحميله وحاول مجددًا."
  };
  function showError(error) {
    status.textContent = t(error.message, errorText[error.message] || "تعذّر حفظ التغييرات أو تحميل الأسئلة.");
  }
  async function remove(entry, control) {
    if (!confirm(t("Delete this question from The Outsider?", "هل تريد حذف هذا السؤال من اللاعب الدخيل؟"))) return;
    control.disabled = true;
    try {
      await v17Request(endpoint, "DELETE", { id: entry.id, revision: entry.revision });
      questions = questions.filter(item => item.id !== entry.id);
      if (edited?.id === entry.id) edited = null;
      render();
      status.textContent = t("Question deleted.", "تم حذف السؤال.");
    } catch (error) { showError(error); }
    finally { control.disabled = false; }
  }
  function render() {
    const summary = new Intl.NumberFormat(t("en", "ar"));
    const total = summary.format(questions.length), enabled = summary.format(questions.filter(item => item.enabled).length);
    const find = el("input");
    find.type = "search";
    find.placeholder = t("Search in either language", "ابحث بأيٍّ من اللغتين");
    find.value = search;
    const selectCategory = select([["", t("All categories", "جميع التصنيفات")], ...categoryOptions()], filter);
    const results = el("div");
    function list() {
      const term = search.trim().toLowerCase();
      const matches = questions.filter(item => (!filter || item.category === filter) &&
        (!term || item.prompt.toLowerCase().includes(term) || item.promptAr.includes(term)));
      const pages = Math.max(1, Math.ceil(matches.length / 20));
      page = Math.min(page, pages - 1);
      const rows = el("div", undefined, "outsider-questions");
      for (const entry of matches.slice(page * 20, page * 20 + 20)) {
        const row = el("article");
        const first = el("b", t(entry.prompt, entry.promptAr));
        const second = el("div", t(entry.promptAr, entry.prompt));
        first.dir = second.dir = "auto";
        const range = `${summary.format(entry.min)}–${summary.format(entry.max)}`;
        row.append(first, second, el("small", `${categoryLabel(entry.category)} · ${range} · ${entry.enabled ? t("Enabled", "مفعّل") : t("Disabled", "معطّل")}`),
          el("div", undefined, "outsider-actions"));
        row.lastChild.append(button(t("Edit", "عدّل"), () => {
          edited = entry;
          render();
          tab.querySelector("textarea")?.focus();
        }), button(t("Delete", "احذف"), control => remove(entry, control)));
        rows.append(row);
      }
      const previous = button(t("Previous", "السابق"), () => { page--; list(); });
      const next = button(t("Next", "التالي"), () => { page++; list(); });
      previous.disabled = page === 0;
      next.disabled = page >= pages - 1;
      const navigation = el("div", undefined, "outsider-actions");
      navigation.append(previous, el("span", `${summary.format(page + 1)} / ${summary.format(pages)}`), next);
      results.replaceChildren(matches.length ? rows : el("p", t("No matching questions.", "لا توجد أسئلة مطابقة.")), navigation);
    }
    find.addEventListener("input", () => { search = find.value; page = 0; list(); });
    selectCategory.addEventListener("change", () => { filter = selectCategory.value; page = 0; list(); });
    const tools = el("div", undefined, "outsider-actions");
    tools.append(labeled(t("Find a question", "ابحث عن سؤال"), find), labeled(t("Category", "التصنيف"), selectCategory));
    tab.replaceChildren(el("h3", name()), el("p", t(`${total} questions · ${enabled} enabled`, `${total} سؤالًا · ${enabled} مفعّلًا`)), status, form(), tools, results);
    list();
  }
  async function load() {
    if (tab.hidden || loading) return;
    loading = true;
    tab.replaceChildren(status);
    status.textContent = t("Loading questions…", "جارٍ تحميل الأسئلة…");
    try {
      questions = (await v17Request(endpoint)).questions;
      status.textContent = "";
      render();
    } catch (error) {
      showError(error);
      tab.append(button(t("Try again", "حاول مجددًا"), load));
    } finally { loading = false; }
  }
  new MutationObserver(load).observe(tab, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => { if (!tab.hidden && questions.length && !loading) render(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  load();
})();
