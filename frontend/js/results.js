import { h } from "./dom.js";
import { HTML_LANG, t } from "./i18n.js";
import { listenButton } from "./listen.js";
import { highlight } from "./report.js";
import { printSheet } from "./print.js";

const lineLabel = (numbers) => numbers.map((n) => t("lineN", { n })).join(", ");

/** A sentence that lights up its source lines when tapped. */
export function cite(text, lines, lang) {
  const button = h(
    "button",
    { type: "button", class: "cite", "data-cites": lines.join(","), "aria-pressed": "false" },
    h("span", { class: "sentence", lang }, text),
    h("span", { class: "where" }, lineLabel(lines.slice(0, 2))),
  );
  button.addEventListener("click", () => highlight(lines, button));
  return button;
}

function section(title, spoken, lang, language, ...content) {
  return h(
    "section",
    { class: "section" },
    h("div", { class: "section-head" }, h("h2", {}, title), spoken && listenButton(language, spoken)),
    h("div", { lang }, ...content),
  );
}

export function statusText(result) {
  const range = result.reference;
  if (result.status === "text_result") return t(range ? "text_reference" : "text_result", { range });
  if (result.status === "no_range" && range) return t("unreadRange", { range });
  return t(result.status, { range });
}

function numberLine(result) {
  const { low, high, number } = result;
  let min;
  let max;
  if (low !== null && high !== null) {
    const span = high - low;
    min = Math.min(low - span * 0.6, number - span * 0.15);
    max = Math.max(high + span * 0.6, number + span * 0.15);
  } else if (high !== null) {
    min = 0;
    max = Math.max(high * 1.6, number * 1.1);
  } else {
    min = 0;
    max = Math.max(low * 1.8, number * 1.15);
  }
  min = Math.min(Math.max(min, 0), number);
  const at = (value) => ((value - min) / (max - min || 1)) * 100;

  const parts = result.reference.replace(/^\s*(<=|>=|<|>|≤|≥)/, "").split(/\s*(?:-|–|—|to)\s*/);
  const limits =
    low !== null && high !== null
      ? [[low, parts[0].replace("(", "")], [high, parts[1].replace(")", "")]]
      : [[high ?? low, result.reference]];

  const band = h("span", { class: "band" });
  band.style.left = `${at(low ?? min)}%`;
  band.style.width = `${at(high ?? max) - at(low ?? min)}%`;
  const marker = h("span", { class: "marker" });
  marker.style.left = `${at(number)}%`;

  if (limits.length === 2 && at(high) - at(low) < 22) {
    limits.splice(0, 2, [(low + high) / 2, result.reference]);
  }
  const labels = limits.map(([value, label]) => {
    const node = h("span", { class: "limit" }, label);
    node.style.left = `${Math.min(Math.max(at(value), 8), 92)}%`;
    return node;
  });
  return h("div", { class: "line-chart", "aria-hidden": "true" }, h("span", { class: "track" }), band, marker, labels);
}

function resultCard(result, lang) {
  const comparable = ["below", "in_range", "above"].includes(result.status);
  const head = h(
    "div",
    { class: "card-head" },
    h("h3", { lang: "en" }, result.name),
    h("span", { class: "value", lang: "en" }, result.value, result.unit && h("small", {}, result.unit)),
  );
  return h(
    "article",
    { class: "card" },
    head,
    result.simple_name !== result.name && h("p", { class: "simple-name", lang }, result.simple_name),
    h("p", { class: `verdict ${result.status}` }, statusText(result)),
    comparable && numberLine(result),
    result.lab_flag && h("p", { class: "note" }, t("labMark", { flag: result.lab_flag })),
    result.flag_state === "mismatch" && h("p", { class: "flag-note" }, t("flagMismatch")),
    result.flag_state === "not_marked" && h("p", { class: "flag-note" }, t("flagMissing")),
    cite(result.what_it_measures || result.name, result.lines, lang),
  );
}

const spokenResults = (results) =>
  results.map(
    (r) => `${r.name}: ${r.value} ${r.unit ?? ""}. ${statusText(r)}. ${r.what_it_measures}`,
  );

function doctorQuestions(data, lang) {
  return h(
    "ul",
    { class: "questions" },
    data.doctor_questions.map((question, index) => {
      const box = h("input", { type: "checkbox", id: `question-${index}`, checked: true, value: question.text });
      const line = h(
        "button",
        { type: "button", class: "chip", "data-cites": "", "aria-pressed": "false" },
        t("lineN", { n: question.lines[0] }),
      );
      line.addEventListener("click", () => highlight(question.lines, line));
      return h(
        "li",
        {},
        h("label", { for: `question-${index}` }, box, h("span", { lang }, question.text)),
        h("div", { class: "chips" }, line),
      );
    }),
  );
}

export function renderResult(data, resultLanguage) {
  const lang = HTML_LANG[resultLanguage];
  const outside = data.results.filter((r) => r.status === "below" || r.status === "above");
  const inside = data.results.filter((r) => r.status === "in_range");
  const rest = data.results.filter((r) => r.status === "no_range" || r.status === "text_result");
  const texts = (items) => items.map((item) => item.text);
  const sections = [];

  if (data.alarm_lines.length) {
    sections.push(
      h(
        "div",
        { class: "callout" },
        h("p", {}, h("strong", {}, t("alarm"))),
        data.alarm_lines.map((n) => cite(data.lines[n - 1], [n], "en")),
      ),
    );
  }
  if (data.saved) sections.push(h("p", { class: "note" }, t("saved")));

  if (data.key_points.length) {
    sections.push(
      section(t("inShort"), texts(data.key_points), lang, resultLanguage,
        data.key_points.map((point) => cite(point.text, point.lines, lang))),
    );
  }
  if (outside.length) {
    sections.push(
      section(t("outside"), spokenResults(outside), null, resultLanguage,
        outside.map((result) => resultCard(result, lang))),
    );
  }
  if (inside.length) {
    sections.push(
      h(
        "details",
        { class: "section" },
        h("summary", {}, t("inside", { n: inside.length })),
        listenButton(resultLanguage, spokenResults(inside)),
        inside.map((result) => resultCard(result, lang)),
      ),
    );
  }
  if (rest.length) {
    sections.push(
      section(t("noRange"), spokenResults(rest), null, resultLanguage,
        rest.map((result) => resultCard(result, lang))),
    );
  }
  if (data.findings.length) {
    sections.push(
      section(t("findings"), texts(data.findings), lang, resultLanguage,
        data.findings.map((item) => cite(item.text, item.lines, lang))),
    );
  }
  if (data.words.length) {
    sections.push(
      section(
        t("words"),
        data.words.map((w) => `${w.term}: ${w.meaning}`),
        null,
        resultLanguage,
        h("dl", { class: "words" }, data.words.map((w) => [h("dt", { lang: "en" }, w.term), h("dd", { lang }, w.meaning)])),
      ),
    );
  }
  if (data.unexplained.length) {
    const block = section(
      t("unexplained"),
      null,
      null,
      resultLanguage,
      h("p", { class: "note" }, t("unexplainedHelp")),
      data.unexplained.map((n) => cite(data.lines[n - 1], [n], "en")),
    );
    block.classList.add("unexplained");
    sections.push(block);
  }
  if (data.doctor_questions.length) {
    sections.push(
      section(
        t("askDoctor"),
        texts(data.doctor_questions),
        null,
        resultLanguage,
        doctorQuestions(data, lang),
        h("button", { type: "button", class: "button", onclick: () => printSheet(data, resultLanguage) }, t("printSheet")),
      ),
    );
  }
  return sections;
}
