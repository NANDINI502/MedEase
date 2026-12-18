// Sentences about results that the cards, the printed sheet and the shared message all use.
import { t } from "./i18n.js";

export const outsideResults = (data) => data.results.filter((r) => r.status === "below" || r.status === "above");

export const withUnit = ({ value, unit }) => (unit ? `${value} ${unit}` : value);

export function statusText(result) {
  const range = result.reference;
  if (result.status === "text_result") return t(range ? "text_reference" : "text_result", { range });
  if (result.status === "no_range" && range) return t("unreadRange", { range });
  return t(result.status, { range });
}

/** "9.1 → 10.2 g/dL", naming both units only when they differ. */
export function thenAndNow(row) {
  const before = row.change === "units_differ" ? withUnit(row.before) : row.before.value;
  return `${before} → ${withUnit(row.now)}`;
}

// A lab mark that disagrees with the printed range deserves a look as well.
export const needsLook = (r) => r.status === "below" || r.status === "above" || r.flag_state === "mismatch";
export const inRange = (r) => r.status === "in_range";
