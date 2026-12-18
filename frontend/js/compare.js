// The "Then and now" card: this report beside an earlier one. The comparison itself is made by the server.
import * as api from "./api.js";
import { statusChip } from "./card.js";
import { jump } from "./cite.js";
import { $, h, toLines } from "./dom.js";
import { readFile } from "./files.js";
import { t } from "./i18n.js";
import { patientName } from "./patient.js";
import { problemBox } from "./problem.js";
import { thenAndNow } from "./wording.js";

const fresh = () => ({ now: "", canJump: true, offers: [], writing: false, draft: "", problem: null, result: null });
let state = fresh();
// A new report or a second press makes an older reply stale.
let run = 0;

export const comparedRows = () => state.result?.rows ?? [];

/** Forget the last comparison. `offers` are earlier reports for one tap: { key, values, text }. */
export function startComparing(now, offers) {
  run += 1;
  state = { ...fresh(), now, offers: offers.filter((offer) => offer.text) };
}

async function compareWith(before) {
  if (!toLines(before).length) return update({ problem: "empty" });
  const current = ++run;
  const body = await api.compare(before, state.now);
  if (current !== run) return;
  if (body.error) return update({ draft: before, writing: true, problem: body.error });
  const names = [before, state.now].map((text) => patientName(toLines(text)).toLowerCase());
  const otherPerson = names.every(Boolean) && names[0] !== names[1];
  update({ result: { ...body, otherPerson }, writing: false, problem: null });
  $("#compare h2").focus();
}

async function addFile(file) {
  if (!file) return;
  const current = ++run;
  const result = await readFile(file, "confirmCompare");
  if (current !== run) return;
  if (result?.text) return compareWith(result.text);
  if (result) update({ problem: result.problem });
  $("#compare").scrollIntoView({ block: "start" });
}

function update(changes) {
  Object.assign(state, changes);
  renderCompare();
}

const button = (className, label, onclick) => h("button", { type: "button", class: className, onclick }, label);

function invitation() {
  const file = h("input", { type: "file", accept: ".pdf,.txt,.jpg,.jpeg,.png,application/pdf,text/plain,image/jpeg,image/png", hidden: true });
  file.addEventListener("change", () => addFile(file.files[0]));
  const write = () => {
    update({ writing: true, problem: null });
    $("#earlier").focus();
  };
  return [
    h("p", { class: "soft" }, t("compareHelp")),
    state.problem && problemBox(state.problem),
    file,
    h(
      "div",
      { class: "actions" },
      state.offers.map(({ key, values, text }) => button("button", t(key, values?.()), () => compareWith(text))),
      button("link", t("upload"), () => file.click()),
      button("link", t("pasteOwn"), write),
    ),
  ];
}

function form() {
  const text = h("textarea", { id: "earlier", class: "ruled", lang: "en", spellcheck: "false", placeholder: t("pastePlaceholder") });
  text.value = state.draft;
  text.addEventListener("input", () => (state.draft = text.value));
  return [
    h("label", { for: "earlier" }, t("earlierLabel")),
    text,
    state.problem && problemBox(state.problem),
    h(
      "div",
      { class: "actions" },
      button("button primary", t("compare"), () => compareWith(state.draft)),
      button("link", t("cancel"), () => update({ writing: false, problem: null })),
    ),
  ];
}

function changeRow(row) {
  return h(
    "li",
    { class: "change" },
    h("span", { class: "friendly", lang: "en" }, row.name),
    h("span", { class: "row-value", lang: "en" }, thenAndNow(row)),
    h("span", { class: "chips" }, statusChip(row.before.status), h("span", { "aria-hidden": "true" }, "→"), statusChip(row.now.status)),
    h("p", {}, t(`change_${row.change}`)),
    row.ranges_differ && row.change !== "units_differ" && h("p", { class: "flag-note" }, t("rangesDiffer")),
    state.canJump && button("hand-link", t("seeOnReport"), () => jump([row.line])),
  );
}

function outcome({ rows, only_now: onlyNow, only_before: onlyBefore, otherPerson }) {
  return [
    otherPerson && h("div", { class: "callout", role: "alert" }, h("p", {}, t("otherPerson"))),
    rows.length ? h("ul", { class: "rows" }, rows.map(changeRow)) : h("p", {}, t("nothingToCompare")),
    onlyNow.length > 0 && h("p", { class: "soft" }, t("onlyNow", { names: onlyNow.join(", ") })),
    onlyBefore.length > 0 && h("p", { class: "soft" }, t("onlyBefore", { names: onlyBefore.join(", ") })),
    rows.length > 0 && h("p", { class: "soft" }, t("compareCaution")),
    h("div", { class: "actions" }, button("button", t("compareAnother"), () => update({ result: null, problem: null }))),
  ];
}

export function renderCompare() {
  const content = state.result ? outcome(state.result) : state.writing ? form() : invitation();
  $("#compare").replaceChildren(
    h("div", { class: "card-title" }, h("h2", { tabindex: "-1" }, t("compareHeading"))),
    h("div", { class: "compare" }, content),
  );
}

/** Show the card under the results. Lines can be opened only when the sheet shows the whole report. */
export function showCompare(canJump) {
  state.canJump = canJump;
  $("#compare").hidden = false;
  renderCompare();
}
