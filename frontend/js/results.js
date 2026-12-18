// The four result cards.
import { cite, jump } from "./cite.js";
import { h, reducedMotion, toast, vars } from "./dom.js";
import { HTML_LANG, t } from "./i18n.js";
import { listenButton } from "./listen.js";
import { printSheet, questionsToTake } from "./print.js";

// A lab mark that disagrees with the printed range deserves a look as well.
const needsLook = (r) => r.status === "below" || r.status === "above" || r.flag_state === "mismatch";
const inRange = (r) => r.status === "in_range";
const CHIP = { below: "low", above: "high", in_range: "in", no_range: "note", text_result: "note" };

function card(title, spoken, language, ...content) {
  return h(
    "section",
    { class: "card" },
    h("div", { class: "card-title" }, title, spoken.length > 0 && listenButton(language, spoken)),
    ...content,
  );
}

export function statusText(result) {
  const range = result.reference;
  if (result.status === "text_result") return t(range ? "text_reference" : "text_result", { range });
  if (result.status === "no_range" && range) return t("unreadRange", { range });
  return t(result.status, { range });
}

function countUp(node, total) {
  if (reducedMotion() || !total) {
    node.textContent = total;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const done = Math.min(1, Math.max(0, (now - start) / 600));
    node.textContent = Math.round(total * done);
    if (done < 1) requestAnimationFrame(step);
  };
  step(start);
}

function tally(entries) {
  return h(
    "dl",
    { class: "tally" },
    entries.map(([count, label, className]) => {
      const number = h("dd", { class: className });
      countUp(number, count);
      return h("div", {}, h("dt", {}, label), number);
    }),
  );
}

function shortVersion(data, lang, language, extra) {
  const { results, words } = data;
  const entries = [];
  if (results.length) {
    entries.push([results.filter(needsLook).length, t("tallyLook"), "red"]);
    entries.push([results.filter(inRange).length, t("tallyIn")]);
  }
  if (words.length) entries.push([words.length, t("tallyWords")]);
  return card(
    h("p", { class: "hand red" }, t("inShort")),
    data.key_points.map((point) => point.text),
    language,
    data.alarm_lines.length > 0 &&
      h(
        "div",
        { class: "callout" },
        h("p", {}, h("strong", {}, t("alarm"))),
        data.alarm_lines.map((n) => cite(data.lines[n - 1], [n], "en")),
      ),
    h("h2", { class: "headline", lang }, data.title || t("yourReport")),
    h("div", { class: "overview" }, data.key_points.map((point) => cite(point.text, point.lines, lang))),
    entries.length > 0 && tally(entries),
    extra,
  );
}

function rangeBar(result, index) {
  const { low, high, number } = result;
  const lo = low ?? 0;
  const hi = high ?? lo * 2;
  const pad = 0.8 * (hi - lo);
  const min = low === null ? 0 : Math.min(number, Math.max(0, lo - pad));
  const max = Math.max(hi + pad, number * 1.05, min + 1e-9);
  const at = (value) => ((value - min) / (max - min)) * 100;
  // With no printed upper limit, the normal zone runs to the end of the bar.
  const start = at(lo);
  const end = high === null ? 100 : at(hi);

  const printed = result.reference.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  let labels;
  if (low === null) labels = [[end, result.reference]];
  else if (high === null) labels = [[start, result.reference]];
  else if (end - start < 26) labels = [[(start + end) / 2, result.reference]];
  else labels = [[start, printed[0] ?? String(low)], [end, printed[1] ?? String(high)]];

  const bar = h(
    "span",
    { class: `range ${CHIP[result.status]}`, "aria-hidden": "true" },
    h("span", { class: "track" }),
    h("span", { class: "zone" }),
    h("span", { class: "dot" }),
    labels.map(([position, label]) =>
      vars(h("span", { class: "limit" }, label), { at: `${Math.min(Math.max(position, 12), 88)}%` }),
    ),
  );
  return vars(bar, {
    from: `${start}%`,
    size: `${end - start}%`,
    value: `${at(number)}%`,
    wait: `${index * 70}ms`,
  });
}

function resultRow(result, index, lang) {
  const id = `finding-${index}`;
  const comparable = ["below", "in_range", "above"].includes(result.status);
  const button = h(
    "button",
    { type: "button", class: "row", "aria-expanded": "false", "aria-controls": id },
    h(
      "span",
      { class: "row-name" },
      h("span", { class: "friendly", lang }, result.simple_name || result.name),
      h("span", { class: `chip ${CHIP[result.status]}` }, t(`chip_${CHIP[result.status]}`)),
      result.simple_name !== result.name && h("small", { lang: "en" }, result.name),
    ),
    h("span", { class: "row-value", lang: "en" }, result.value, result.unit && h("small", {}, ` ${result.unit}`)),
    comparable && rangeBar(result, index),
  );
  const panel = h(
    "div",
    { class: "more", id, inert: true },
    h(
      "div",
      {},
      h("p", {}, h("strong", {}, statusText(result))),
      result.what_it_measures && h("p", { lang }, result.what_it_measures),
      result.lab_flag && h("p", { class: "soft" }, t("labMark", { flag: result.lab_flag })),
      result.flag_state === "mismatch" && h("p", { class: "flag-note" }, t("flagMismatch")),
      result.flag_state === "not_marked" && h("p", { class: "flag-note" }, t("flagMissing")),
      h("button", { type: "button", class: "hand-link", onclick: () => jump(result.lines) }, t("seeOnReport")),
    ),
  );
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    panel.inert = !open;
  });
  return h("li", {}, button, panel);
}

const FILTERS = [
  ["look", needsLook],
  ["all", () => true],
  ["in", inRange],
];

/** The result rows with their filter buttons. */
function resultList(results, lang) {
  const rows = results.map((result, index) => resultRow(result, index, lang));
  const empty = h("p", { class: "soft" }, t("filterEmpty"));
  const tabs = FILTERS.map(([name, keep]) =>
    h(
      "button",
      { type: "button", onclick: () => choose(name) },
      `${t(`filter_${name}`)} `,
      h("span", { class: "count" }, String(results.filter(keep).length)),
    ),
  );
  function choose(chosen) {
    FILTERS.forEach(([name, keep], index) => {
      tabs[index].setAttribute("aria-pressed", String(name === chosen));
      if (name !== chosen) return;
      results.forEach((result, row) => (rows[row].hidden = !keep(result)));
      empty.hidden = results.some(keep);
    });
  }
  choose(results.some(needsLook) ? "look" : "all");
  return [
    h("div", { class: "segments", role: "group", "aria-label": t("stoodOut") }, tabs),
    h("ul", { class: "rows" }, rows),
    empty,
  ];
}

function stoodOut(data, lang, language) {
  const { results, findings, unexplained } = data;
  if (!results.length && !findings.length && !unexplained.length) return null;
  const spoken = [
    ...results.map((r) => `${r.name}: ${r.value} ${r.unit ?? ""}. ${statusText(r)}. ${r.what_it_measures}`),
    ...findings.map((item) => item.text),
  ];
  return card(
    h("h2", {}, t("stoodOut")),
    spoken,
    language,
    results.length > 0 && h("div", {}, resultList(results, lang)),
    findings.length > 0 &&
      h(
        "div",
        { class: "block" },
        h("h3", {}, t("findings")),
        findings.map((item) => cite(item.text, item.lines, lang)),
      ),
    unexplained.length > 0 &&
      h(
        "div",
        { class: "block unexplained" },
        h("h3", {}, t("unexplained")),
        h("p", { class: "soft" }, t("unexplainedHelp")),
        unexplained.map((n) => cite(data.lines[n - 1], [n], "en")),
      ),
  );
}

function flipCard(word, lang) {
  const back = h("span", { class: "face back", lang, "aria-hidden": "true" }, word.meaning);
  const front = h(
    "span",
    { class: "face front" },
    h("span", { class: "term", lang: "en" }, word.term),
    h("small", {}, t("whatMeans")),
  );
  const button = h(
    "button",
    { type: "button", class: "flip", "aria-pressed": "false" },
    h("span", { class: "flip-inner" }, front, back),
  );
  button.addEventListener("click", () => {
    const turned = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(turned));
    back.setAttribute("aria-hidden", String(!turned));
  });
  return button;
}

async function copyQuestions() {
  try {
    await navigator.clipboard.writeText(questionsToTake().map((text) => `• ${text}`).join("\n"));
    toast(t("copied"));
  } catch {
    toast(t("copyFailed"));
  }
}

function forDoctor(data, lang, language) {
  return card(
    h("h2", {}, t("askDoctor")),
    data.doctor_questions.map((question) => question.text),
    language,
    h(
      "ul",
      { class: "questions" },
      data.doctor_questions.map((question) =>
        h(
          "li",
          {},
          h(
            "label",
            {},
            h("input", { type: "checkbox", value: question.text }),
            h("span", { lang }, h("span", { class: "strike" }, question.text)),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button", onclick: copyQuestions }, t("copyList")),
      h("button", { type: "button", class: "button", onclick: () => printSheet(data, language) }, t("printSheet")),
    ),
  );
}

export function renderResult(data, language, extra) {
  const lang = HTML_LANG[language];
  const cards = [
    shortVersion(data, lang, language, extra),
    stoodOut(data, lang, language),
    data.words.length > 0 &&
      card(
        h("h2", {}, t("words")),
        data.words.map((w) => `${w.term}: ${w.meaning}`),
        language,
        h("div", { class: "flips" }, data.words.map((word) => flipCard(word, lang))),
      ),
    data.doctor_questions.length > 0 && forDoctor(data, lang, language),
  ].filter(Boolean);
  cards.forEach((node, index) => vars(node, { i: index }));
  return cards;
}

/** Let the dots travel from the left edge once the cards are on the page. */
export function settleRanges() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const bar of document.querySelectorAll(".range")) bar.classList.add("go");
    }),
  );
}
