// A short WhatsApp message. It leaves out the patient's name, and nothing is sent until the person sends it.
import { comparedRows } from "./compare.js";
import { t } from "./i18n.js";
import { questionsToTake } from "./print.js";
import { outsideResults, statusText, thenAndNow, withUnit } from "./wording.js";

// Very long links do not open, so the message keeps to the first few of each.
const MOST = 10;

function block(title, lines) {
  if (!lines.length) return "";
  const more = lines.length > MOST ? [t("andMore", { n: lines.length - MOST })] : [];
  return [`*${title}*`, ...lines.slice(0, MOST).map((line) => `• ${line}`), ...more].join("\n");
}

export function shareText(data) {
  return [
    `*MedEase: ${data.title || t("yourReport")}*`,
    block(t("sheetOutside"), outsideResults(data).map((r) => `${r.name}: ${withUnit(r)}. ${statusText(r)}`)),
    block(t("compareHeading"), comparedRows().map((row) => `${row.name}: ${thenAndNow(row)}. ${t(`change_${row.change}`)}`)),
    block(t("sheetQuestions"), questionsToTake()),
    t("sheetFoot"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function shareOnWhatsApp(data) {
  open(`https://wa.me/?text=${encodeURIComponent(shareText(data))}`, "_blank", "noopener");
}
