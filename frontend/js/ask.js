import * as api from "./api.js";
import { jump } from "./cite.js";
import { setUpDictation, stopDictation } from "./dictate.js";
import { $, h, reducedMotion } from "./dom.js";
import { HTML_LANG, language, t } from "./i18n.js";
import { problemBox } from "./problem.js";

let report = null;
let urgentPattern = null;
let history = [];
let session = 0;
let busy = false;

export function setUrgentPattern(pattern) {
  urgentPattern = new RegExp(pattern, "i");
}

/** The first bubble, kept in the language of the page until something is asked. */
export function greet() {
  if (history.length || busy) return;
  $("#thread").replaceChildren(h("p", { class: "bubble answer" }, t("greeting")));
}

export function startAsking(text, partial) {
  session += 1;
  busy = false;
  report = { text, partial };
  history = [];
  greet();
  $("#question").value = "";
  $("#ask").hidden = false;
}

export function stopAsking() {
  session += 1;
  report = null;
  stopDictation();
  $("#ask").hidden = true;
}

export function showSuggestions(questions, resultLanguage) {
  $("#suggestions").replaceChildren(
    ...questions.map((question) =>
      h("button", { type: "button", lang: HTML_LANG[resultLanguage], onclick: () => submit(question) }, question),
    ),
  );
}

const urgentNote = () => h("div", { class: "callout", role: "alert" }, h("p", {}, h("strong", {}, t("urgent"))));

function waiting() {
  const blip = $("#blip").content.cloneNode(true);
  return h("div", { class: "bubble answer" }, h("span", { class: "visually-hidden" }, t("checkingAnswer")), blip);
}

function answerBubble(result, lang) {
  const missing = result.status === "not_in_report";
  return h(
    "div",
    { class: `bubble answer${missing || result.status === "unconfirmed" ? " missing" : ""}` },
    missing && h("p", { class: "hand" }, t("notInReport")),
    result.status === "word_meaning" && h("p", { class: "small" }, t("word_meaning")),
    h("p", { lang }, result.text),
    result.status === "needs_doctor" && h("p", {}, h("strong", {}, t("needs_doctor"))),
    result.lines.length > 0 &&
      h(
        "div",
        { class: "from" },
        result.lines.map((n) => h("button", { type: "button", onclick: () => jump([n]) }, t("fromLine", { n }))),
      ),
  );
}

/** Scroll only the chat log, so the page itself never jumps. */
function follow(node) {
  const log = $("#thread");
  const top = log.scrollTop + node.getBoundingClientRect().top - log.getBoundingClientRect().top - 12;
  log.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
}

async function submit(question) {
  question = question.trim();
  if (!question || !report || busy) return;
  busy = true;
  stopDictation();
  const asked = session;
  const answerLanguage = language();
  const urgent = urgentPattern?.test(question.replace(/[‘’]/g, "'").replace(/\s+/g, " "));
  const reply = waiting();
  const turn = h("div", { class: "turn" }, h("p", { class: "bubble asked" }, question), urgent && urgentNote(), reply);
  $("#thread").append(turn);
  $("#question").value = "";
  follow(turn);

  const result = await api.ask({
    text: report.text,
    partial: report.partial,
    question,
    language: answerLanguage,
    history: history.slice(-2),
  });
  if (asked !== session) return;
  busy = false;
  if (result.urgent && !urgent) turn.insertBefore(urgentNote(), reply);

  if (result.error) {
    $("#question").value ||= question;
    const code = result.error === "failed" ? "ask_failed" : result.error;
    reply.replaceWith(
      problemBox(code, result.retry_after, () => {
        if (busy) return;
        turn.remove();
        submit(question);
      }),
    );
  } else {
    history.push({ question, answer: result.text.slice(0, 1500) });
    reply.replaceWith(answerBubble(result, HTML_LANG[answerLanguage]));
  }
  follow(turn);
}

export function setUpAsk() {
  setUpDictation();
  $("#ask-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submit($("#question").value);
  });
}
