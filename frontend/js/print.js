import { comparedRows } from "./compare.js";
import { $, h } from "./dom.js";
import { HTML_LANG, t } from "./i18n.js";
import { patientLine } from "./patient.js";
import { outsideResults, statusText, thenAndNow, withUnit } from "./wording.js";

/** The questions not crossed off yet, or all of them once every one is crossed off. */
export function questionsToTake() {
  const boxes = [...document.querySelectorAll(".questions input")];
  const open = boxes.filter((box) => !box.checked);
  return (open.length ? open : boxes).map((box) => box.value);
}

const table = (rows) => h("table", {}, rows.map((cells) => h("tr", {}, cells.map((cell) => h("td", {}, cell)))));

const section = (title, content) => h("section", {}, h("h2", {}, title), content);

const writingLine = () => h("div", { class: "writing" });

export function buildSheet(data, resultLanguage) {
  const lang = HTML_LANG[resultLanguage];
  const patient = patientLine(data.lines);
  const outside = outsideResults(data).map((r) => [r.name, withUnit(r), statusText(r)]);
  const changes = comparedRows().map((row) => [row.name, thenAndNow(row), t(`change_${row.change}`)]);
  const questions = questionsToTake().map((text) => h("li", {}, h("span", { lang }, text), writingLine()));

  const parts = [
    h("h1", {}, `MedEase: ${data.title || t("yourReport")}`),
    patient && h("p", {}, patient),
    outside.length > 0 && section(t("sheetOutside"), table(outside)),
    changes.length > 0 && section(t("compareHeading"), table(changes)),
    questions.length > 0 && section(t("sheetQuestions"), h("ol", {}, questions)),
    h("div", { class: "print-pair" }, section(t("sheetSymptoms"), writingLine()), section(t("sheetMedicines"), writingLine())),
    h("p", { class: "print-foot" }, t("sheetFoot")),
  ];
  $("#print-sheet").replaceChildren(...parts.filter(Boolean));
}

export function printSheet(data, resultLanguage) {
  buildSheet(data, resultLanguage);
  window.print();
}
