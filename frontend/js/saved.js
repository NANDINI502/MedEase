// Saving a report on this device, and the "My reports" page that groups them by person.
import { $, h, toast, toLines } from "./dom.js";
import { HTML_LANG, language, t } from "./i18n.js";
import { patientName, reportDate } from "./patient.js";
import { findSaved, removeAllReports, removeReport, savedReports, saveReport } from "./store.js";
import { show } from "./view.js";

let openReport = () => {};

export const showDate = (date) =>
  new Date(`${date}T00:00`).toLocaleDateString(`${HTML_LANG[language()]}-IN`, { day: "numeric", month: "short", year: "numeric" });

const people = () => [...new Set(savedReports().map((report) => report.person))];

/** Ask whose report it is and when it was made. Resolves null when cancelled. */
function askDetails(text) {
  const lines = toLines(text);
  const dialog = $("#save");
  $("#save-person").value = patientName(lines).replace(/\s*\(.*\)$/, "");
  $("#save-date").value = reportDate(lines);
  $("#people").replaceChildren(...people().map((person) => h("option", { value: person })));
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise((resolve) => {
    const finish = () =>
      resolve(dialog.returnValue === "ok" ? { person: $("#save-person").value.trim(), date: $("#save-date").value } : null);
    dialog.addEventListener("close", finish, { once: true });
  });
}

/** The save button, or whose name the report is saved under. `report` is { text, title, medicines, explained }. */
export function saveControl(report, changed) {
  const saved = findSaved(report.text);
  if (saved) {
    return h(
      "div",
      { class: "actions save" },
      h("span", { class: "soft" }, t("savedFor", { person: saved.person })),
      h("button", { type: "button", class: "link", onclick: showSavedReports }, t("myReports")),
    );
  }
  const save = async () => {
    const details = await askDetails(report.text);
    if (!details) return;
    if (!saveReport({ ...report, ...details })) toast(t("saveFailed"));
    changed();
  };
  return h("div", { class: "actions save" }, h("button", { type: "button", class: "button", onclick: save }, t("saveReport")));
}

function savedRow(report) {
  const remove = () => {
    if (!confirm(t("removeSure"))) return;
    removeReport(report.text);
    renderSavedReports();
    $("#saved-heading").focus();
  };
  return h(
    "li",
    {},
    h("button", { type: "button", class: "open", onclick: () => openReport(report.text) }, report.title, h("small", {}, showDate(report.date))),
    h("button", { type: "button", class: "link", "aria-label": `${t("remove")}: ${report.title}`, onclick: remove }, t("remove")),
  );
}

export function renderSavedReports() {
  const reports = savedReports();
  const clear = () => {
    if (!confirm(t("removeAllSure"))) return;
    removeAllReports();
    renderSavedReports();
    $("#saved-heading").focus();
  };
  $("#saved-list").replaceChildren(
    ...people().map((person) =>
      h(
        "section",
        { class: "person" },
        h("h2", {}, person),
        h("ul", { class: "saved-list" }, reports.filter((report) => report.person === person).map(savedRow)),
      ),
    ),
    reports.length
      ? h("button", { type: "button", class: "link", onclick: clear }, t("removeAll"))
      : h("p", {}, t("noReports")),
  );
}

export function showSavedReports() {
  renderSavedReports();
  show("saved", "#saved-heading");
}

export function setUpSaved(open) {
  openReport = open;
  $("#my-reports").addEventListener("click", showSavedReports);
}
