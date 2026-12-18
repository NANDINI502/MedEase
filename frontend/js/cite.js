import { $, h } from "./dom.js";
import { t } from "./i18n.js";
import { jumpTo } from "./report.js";

/** Show the cited lines on the sheet, closing the text box if it is covering them. */
export function jump(lines) {
  if (!$("#compose").hidden) $("#back-to-report").click();
  jumpTo(lines);
}

/** A sentence that takes you to its source lines when tapped. */
export function cite(text, lines, lang) {
  return h(
    "button",
    { type: "button", class: "cite", onclick: () => jump(lines) },
    h("span", { lang }, text),
    " ",
    h("span", { class: "where" }, lines.slice(0, 2).map((n) => t("lineN", { n })).join(", ")),
  );
}
