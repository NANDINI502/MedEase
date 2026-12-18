// The four result cards.
import { card, statusChip, statusClass } from "./card.js";
import { cite, jump } from "./cite.js";
import { h, toast, vars } from "./dom.js";
import { HTML_LANG, t } from "./i18n.js";
import { printSheet, questionsToTake } from "./print.js";
import { shareOnWhatsApp } from "./share.js";
import { inRange, needsLook, statusText } from "./wording.js";

/** The lines behind the summary at the top of the page. */
function sources(points) {
  const lines = [...new Set(points.flatMap((point) => point.lines))].sort((a, b) => a - b);
  return h(
    "div",
    { class: "actions sources" },
    lines.map((n) => h("button", { type: "button", class: "where", onclick: () => jump([n]) }, `${t("lineN", { n })} →`)),
  );
}

function shortVersion(data, lang, language, extra) {
  return card(
    "card-short",
    h("p", { class: "hand" }, t("inShort")),
    data.key_points.map((point) => point.text),
    language,
    h("h2", { class: "headline", lang }, data.title || t("yourReport")),
    data.alarm_lines.length > 0 &&
      h(
        "div",
        { class: "callout" },
        h("p", {}, h("strong", {}, t("alarm"))),
        data.alarm_lines.map((n) => cite(data.lines[n - 1], [n], "en")),
      ),
    h("p", { class: "soft" }, t("heroLine")),
    sources(data.key_points),
    ...extra,
  );
}

function rangeBar(result, index) {
  const { low, high, number } = result;
  const lo = low ?? 0;
  const hi = high ?? lo * 2;
  const span = hi - lo || 1;
  const min = low === null ? 0 : Math.min(Math.max(0, lo - span * 0.8), number - span * 0.25);
  const max = Math.max(hi + span * 0.8, number + span * 0.25);
  const at = (value) => ((value - min) / (max - min)) * 100;
  // With no printed limit on a side, the normal zone runs to that end of the bar.
  const start = low === null ? 0 : at(lo);
  const end = high === null ? 100 : at(hi);

  const printed = result.reference.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  let labels;
  if (low === null) labels = [[end, printed[0] ?? high]];
  else if (high === null) labels = [[start, printed[0] ?? low]];
  else if (end - start < 14) labels = [[(start + end) / 2, result.reference]];
  else labels = [[start, printed[0] ?? low], [end, printed[1] ?? high]];

  const bar = h(
    "span",
    { class: "range", "aria-hidden": "true" },
    h("span", { class: "track" }),
    h("span", { class: "zone" }),
    h("span", { class: "marker" }),
    labels.map(([position, label]) =>
      vars(h("span", { class: "limit" }, String(label)), { at: `${Math.min(Math.max(position, 4), 96)}%` }),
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
      statusChip(result.status),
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
  return h("li", { class: statusClass(result.status) }, button, panel);
}

const FILTERS = [
  ["look", needsLook],
  ["all", () => true],
  ["in", inRange],
];

/** The filter buttons, and the result rows they choose from. */
function resultList(results, lang) {
  const rows = results.map((result, index) => resultRow(result, index, lang));
  const empty = h("p", { class: "soft" }, t("filterEmpty"));
  const tabs = FILTERS.map(([name]) =>
    h("button", { type: "button", onclick: () => choose(name) }, t(`filter_${name}`)),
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
  return {
    filters: h("div", { class: "segments", role: "group", "aria-label": t("stoodOut") }, tabs),
    list: h("div", {}, h("ul", { class: "rows" }, rows), empty),
  };
}

function stoodOut(data, lang, language) {
  const { results, findings, unexplained } = data;
  if (!results.length && !findings.length && !unexplained.length) return null;
  const { filters, list } = results.length ? resultList(results, lang) : {};
  const spoken = [
    ...results.map((r) => `${r.name}: ${r.value} ${r.unit ?? ""}. ${statusText(r)}. ${r.what_it_measures}`),
    ...findings.map((item) => item.text),
  ];
  return card(
    "card-results",
    [h("h2", {}, t("stoodOut")), filters],
    spoken,
    language,
    list,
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

/** A word sealed in the blister pack. Pressing it pops the capsule and shows the meaning. */
function capsule(word, lang) {
  const meaning = h("span", { class: "meaning", lang, "aria-hidden": "true" }, word.meaning);
  const button = h(
    "button",
    { type: "button", "aria-expanded": "false" },
    h(
      "span",
      { class: "seal", "aria-hidden": "true" },
      h("span", { class: "torn" }),
      h("span", { class: "dome" }, h("span", { class: "cap" }, h("i"), h("i"))),
    ),
    h("span", { class: "term", lang: "en" }, word.term),
    h("span", { class: "press" }, t("pressToPop")),
    meaning,
  );
  button.addEventListener("click", () => {
    const popped = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(popped));
    meaning.setAttribute("aria-hidden", String(!popped));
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
    "card-doctor",
    [
      h(
        "div",
        { class: "rx-title" },
        h("span", { class: "rx-sign", "aria-hidden": "true" }, "Rx"),
        h("div", {}, h("h2", {}, t("askDoctor")), h("small", {}, t("tickOff"))),
      ),
      h("button", { type: "button", class: "button", id: "copy-questions", onclick: copyQuestions }, t("copyList")),
    ],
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
    h("p", { class: "signature", "aria-hidden": "true" }, "MedEase"),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "button", class: "button", onclick: () => shareOnWhatsApp(data) }, t("shareWhatsApp")),
      h("button", { type: "button", class: "button", onclick: () => printSheet(data, language) }, t("printSheet")),
    ),
    h("p", { class: "notice" }, t("shareHelp")),
  );
}

export function renderResult(data, language, extra) {
  const lang = HTML_LANG[language];
  const cards = [
    shortVersion(data, lang, language, extra),
    stoodOut(data, lang, language),
    data.words.length > 0 &&
      card(
        "card-words",
        [h("h2", {}, t("words")), h("p", { class: "hand" }, t("pressPill"))],
        data.words.map((w) => `${w.term}: ${w.meaning}`),
        language,
        h("div", { class: "blister" }, data.words.map((word) => capsule(word, lang))),
      ),
    data.doctor_questions.length > 0 && forDoctor(data, lang, language),
  ].filter(Boolean);
  cards.forEach((node, index) => vars(node, { i: index }));
  return cards;
}

/** Let the capsules slide from the left edge once the cards are on the page. */
export function settleRanges() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const bar of document.querySelectorAll(".range")) bar.classList.add("go");
    }),
  );
}
