import * as api from "./api.js";
import { $, h } from "./dom.js";
import { HTML_LANG, language, t } from "./i18n.js";
import { highlight } from "./report.js";
import { problemBox } from "./problem.js";

let report = null;
let urgentPattern = null;
let history = [];
let session = 0;
let busy = false;

export function setUrgentPattern(pattern) {
  urgentPattern = new RegExp(pattern, "i");
}

function setOpen(open) {
  $("#ask").classList.toggle("open", open);
  const toggle = $("#ask-toggle");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = t(open ? "hideAnswers" : "showAnswers");
}

export function startAsking(text, partial) {
  session += 1;
  busy = false;
  report = { text, partial };
  history = [];
  $("#thread").replaceChildren();
  $("#question").value = "";
  $("#ask").hidden = false;
  setOpen(false);
}

export function stopAsking() {
  session += 1;
  report = null;
  $("#ask").hidden = true;
}

export function relabelAsk() {
  setOpen($("#ask").classList.contains("open"));
}

export function showSuggestions(questions, resultLanguage) {
  $("#suggestions").replaceChildren(
    ...questions.map((question) =>
      h("button", { type: "button", lang: HTML_LANG[resultLanguage], onclick: () => submit(question) }, question),
    ),
  );
}

const urgentNote = () => h("div", { class: "callout urgent", role: "alert" }, h("p", {}, h("strong", {}, t("urgent"))));

function answerNodes(result, lang) {
  const chips = result.lines.map((n) => {
    const chip = h(
      "button",
      { type: "button", class: "chip", "data-cites": String(n), "aria-pressed": "false" },
      t("lineN", { n }),
    );
    chip.addEventListener("click", () => highlight([n], chip));
    return chip;
  });
  return [
    result.status === "word_meaning" && h("p", { class: "note" }, t("word_meaning")),
    h("p", { lang }, result.text),
    result.status === "needs_doctor" && h("p", {}, h("strong", {}, t("needs_doctor"))),
    chips.length > 0 && h("div", { class: "chips" }, chips),
  ].filter(Boolean);
}

async function submit(question) {
  question = question.trim();
  if (!question || !report || busy) return;
  busy = true;
  const asked = session;
  const answerLanguage = language();
  const lang = HTML_LANG[answerLanguage];
  const urgent = urgentPattern?.test(question.replace(/\s+/g, " "));
  const body = h("div", {}, h("p", { class: "status" }, t("checkingAnswer")));
  const turn = h("div", { class: "turn" }, h("p", { class: "asked" }, question), urgent && urgentNote(), body);
  $("#thread").append(turn);
  $("#question").value = "";
  setOpen(true);
  turn.scrollIntoView({ block: "nearest" });

  const result = await api.ask({
    text: report.text,
    partial: report.partial,
    question,
    language: answerLanguage,
    history: history.slice(-2),
  });
  if (asked !== session) return;
  busy = false;
  if (result.urgent && !urgent) turn.insertBefore(urgentNote(), body);

  if (result.error) {
    $("#question").value = question;
    const code = result.error === "failed" ? "ask_failed" : result.error;
    body.replaceChildren(
      problemBox(code, result.retry_after, () => {
        turn.remove();
        submit(question);
      }),
    );
  } else {
    history.push({ question, answer: result.text.slice(0, 1500) });
    body.replaceChildren(...answerNodes(result, lang));
  }
  turn.scrollIntoView({ block: "nearest" });
}

export function setUpAsk() {
  $("#ask-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submit($("#question").value);
  });
  $("#ask-toggle").addEventListener("click", () => setOpen(!$("#ask").classList.contains("open")));
  $("#question").addEventListener("focus", () => setOpen(true));
  $("#ask").addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}
