import { h } from "./dom.js";
import { t } from "./i18n.js";
import { listenButton } from "./listen.js";

const LOOK = { below: ["low", "↓"], above: ["high", "↑"], in_range: ["in", "✓"], no_range: ["note", "•"], text_result: ["note", "•"] };

/** The class that colours everything about a status. */
export const statusClass = (status) => LOOK[status][0];

export function statusChip(status) {
  const [name, sign] = LOOK[status];
  return h("span", { class: `chip ${name}` }, h("span", { "aria-hidden": "true" }, sign), h("span", {}, t(`chip_${name}`)));
}

/** One card of the explanation, with a button that reads `spoken` aloud. */
export function card(id, title, spoken, language, ...content) {
  return h(
    "section",
    { class: "card", id },
    h("div", { class: "card-title" }, title, spoken.length > 0 && listenButton(language, spoken)),
    ...content,
  );
}
