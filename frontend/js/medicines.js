// A prescription: each printed line with its short forms spelled out. The server only sends codes.
import { card } from "./card.js";
import { jump } from "./cite.js";
import { h } from "./dom.js";
import { language, t } from "./i18n.js";

const wording = ({ unclear, codes }) =>
  unclear ? t("medicineUnclear") : codes.map(({ code, ...values }) => t(`rx_${code}`, values)).join(" · ");

function medicineRow(medicine, line) {
  return h(
    "li",
    { class: "medicine" },
    h("p", { class: "printed", lang: "en" }, line),
    h("p", { class: medicine.unclear ? "flag-note" : "friendly" }, wording(medicine)),
    h("button", { type: "button", class: "hand-link", onclick: () => jump([medicine.line]) }, t("seeOnReport")),
  );
}

export function medicineCard({ lines, medicines }, extra) {
  const printed = (medicine) => lines[medicine.line - 1];
  return card(
    "card-short",
    h("h2", {}, t("medicinesHeading")),
    medicines.map((medicine) => `${printed(medicine)}. ${wording(medicine)}`),
    language(),
    h("p", { class: "soft" }, t("medicinesHelp")),
    h("ul", { class: "rows" }, medicines.map((medicine) => medicineRow(medicine, printed(medicine)))),
    h("div", { class: "callout" }, h("p", {}, h("strong", {}, t("medicinesCheck")))),
    ...extra,
  );
}
