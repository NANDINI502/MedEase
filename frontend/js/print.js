import { $, h } from "./dom.js";
import { HTML_LANG, t } from "./i18n.js";
import { statusText } from "./results.js";

/** The questions not crossed off yet, or all of them once every one is crossed off. */
export function questionsToTake() {
  const boxes = [...document.querySelectorAll(".questions input")];
  const open = boxes.filter((box) => !box.checked);
  return (open.length ? open : boxes).map((box) => box.value);
}

export function buildSheet(data, resultLanguage) {
  const lang = HTML_LANG[resultLanguage];
  const outside = data.results.filter((r) => r.status === "below" || r.status === "above");
  const questions = questionsToTake();

  $("#print-sheet").replaceChildren(
    h("h1", {}, `MedEase: ${data.title || t("yourReport")}`),
    outside.length > 0 &&
      h(
        "section",
        {},
        h("h2", {}, t("sheetOutside")),
        h(
          "table",
          {},
          outside.map((r) =>
            h("tr", {}, h("td", {}, r.name), h("td", {}, `${r.value} ${r.unit ?? ""}`), h("td", {}, statusText(r))),
          ),
        ),
      ) || "",
    questions.length > 0 &&
      h(
        "section",
        {},
        h("h2", {}, t("sheetQuestions")),
        h("ol", {}, questions.map((text) => h("li", {}, h("span", { lang }, text), h("div", { class: "writing" })))),
      ) || "",
    h("p", { class: "print-foot" }, t("sheetFoot")),
  );
}

export function printSheet(data, resultLanguage) {
  buildSheet(data, resultLanguage);
  window.print();
}
