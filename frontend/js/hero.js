// The teal band at the top: the summary, the colour key, and the patient monitor.
import { $, h, reducedMotion, toLines } from "./dom.js";
import { HTML_LANG, language, t } from "./i18n.js";
import { patientName, reportDate } from "./patient.js";
import { showDate } from "./saved.js";
import { inRange, needsLook } from "./wording.js";

const twoDigits = (number) => String(number).padStart(2, "0");

function countUp(node, total) {
  if (reducedMotion()) {
    node.textContent = twoDigits(total);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const done = Math.min(1, Math.max(0, (now - start) / 700));
    node.textContent = twoDigits(Math.round(total * done));
    if (done < 1) requestAnimationFrame(step);
  };
  step(start);
}

function reading([className, label, total]) {
  const number = h("b", {});
  countUp(number, total);
  return h("div", { class: className }, number, h("span", {}, label));
}

/** Fill the band for a report. Leave out `data` while it is being explained. */
export function showHero(text, data, dataLanguage = language()) {
  const lines = toLines(text);
  const date = reportDate(lines);
  const results = data?.results ?? [];
  const words = data?.words ?? [];
  const points = data?.key_points ?? [];
  $("#lede").textContent = points.length ? points.map((point) => point.text).join(" ") : t("heroLine");
  $("#lede").lang = HTML_LANG[points.length ? dataLanguage : language()];
  $("#legend").hidden = Boolean(data) && !results.length;
  $("#monitor-name").textContent = patientName(lines);
  $("#monitor-date").textContent = date ? t("reported", { date: showDate(date) }) : "MedEase";

  // Only what the report has is counted. While it is being read, every count waits at zero.
  const counts = [
    (!data || results.length) && ["look", t("tallyLook"), results.filter(needsLook).length],
    (!data || results.length) && ["in-range", t("tallyIn"), results.filter(inRange).length],
    (!data || words.length) && ["words", t("tallyWords"), words.length],
  ].filter(Boolean);
  $("#reads").replaceChildren(...counts.map(reading));
  $("#reads").hidden = !counts.length;
}
