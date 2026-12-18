// The report sheet: numbered lines, highlighted words, sticky notes, and jumping to a cited line.
import { $, h, reducedMotion, vars } from "./dom.js";
import { HTML_LANG, language, t } from "./i18n.js";

let note = null;

export function closeNote(refocus = false) {
  if (!note) return;
  const { node, mark } = note;
  note = null;
  node.remove();
  mark.setAttribute("aria-expanded", "false");
  if (refocus) mark.focus();
}

function openNote(mark, word) {
  const same = note?.mark === mark;
  closeNote();
  if (same) return;
  const node = h(
    "div",
    { class: "sticky-note", role: "status", lang: HTML_LANG[word.language] },
    h("strong", { lang: "en" }, word.term),
    word.meaning,
  );
  // It lies on the page itself, because the sheet would cut it off at its edge.
  document.body.append(node);
  const at = mark.getClientRects()[0];
  const widest = document.documentElement.clientWidth - node.offsetWidth - 12;
  node.style.left = `${Math.max(12, Math.min(at.left, widest)) + scrollX}px`;
  node.style.top = `${at.bottom + scrollY + 12}px`;
  $("#sheet-note").textContent = t("keepGoing");
  mark.setAttribute("aria-expanded", "true");
  note = { node, mark };
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Split a line into plain text and highlighted words. Everything goes in as text, never as markup. */
function markWords(line, pattern, words) {
  if (!pattern) return [line];
  return line.split(pattern).map((piece, index) => {
    // With one capture group, split() puts the matches at the odd positions.
    if (index % 2 === 0) return piece;
    const word = words.get(piece.toLowerCase());
    if (!word) return piece;
    const mark = h("mark", { class: "t", role: "button", tabindex: "0", "aria-expanded": "false" }, piece);
    mark.addEventListener("click", () => openNote(mark, word));
    mark.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openNote(mark, word);
    });
    return mark;
  });
}

const isHeading = (line) =>
  /^[A-Z][A-Za-z ]{2,30}:$/.test(line) ||
  (/[A-Z]{4}/.test(line) && line === line.toUpperCase() && !/\d| {3}/.test(line));

export function showReport(lines, words = [], wordLanguage = language()) {
  closeNote();
  const known = new Map(words.map((word) => [word.term.toLowerCase(), { ...word, language: wordLanguage }]));
  const terms = [...known.keys()].filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegExp);
  const pattern = terms.length ? new RegExp(`(?<![\\p{L}\\d])(${terms.join("|")})(?![\\p{L}\\d])`, "iu") : null;
  $("#report").replaceChildren(
    ...lines.map((line, index) =>
      h(
        "li",
        { "data-line": index + 1, class: isHeading(line) ? "heading" : null },
        h("span", { class: "number" }, String(index + 1)),
        h("span", { class: "text" }, markWords(line, pattern, known)),
      ),
    ),
  );
  const marks = [...document.querySelectorAll("#report mark")];
  marks.forEach((mark, index) => vars(mark, { wait: `${500 + index * 110}ms` }));
  requestAnimationFrame(() => requestAnimationFrame(() => marks.forEach((mark) => mark.classList.add("on"))));
}

/** Set the words around the sheet for its state: reading, ready, or write. */
export function labelSheet(state, hasWords) {
  const count = document.querySelectorAll("#report li").length;
  const notes = { reading: t("readingNote"), ready: hasWords ? t("tapWord") : "", write: t("pasteNote") };
  $("#sheet").dataset.state = state;
  $("#line-count").textContent = count && state !== "write" ? `· ${t("lines", { n: count })}` : "";
  $("#sheet-note").textContent = notes[state];
}

/** Bring the cited lines into view on the sheet and flash them. */
export function jumpTo(numbers) {
  closeNote();
  const rows = numbers.map((number) => $(`#report [data-line="${number}"]`)).filter(Boolean);
  if (!rows.length) return;
  const behavior = reducedMotion() ? "auto" : "smooth";
  const box = $("#sheet-scroll");
  const offset = rows[0].getBoundingClientRect().top - box.getBoundingClientRect().top;
  box.scrollTo({ top: box.scrollTop + offset - (box.clientHeight - rows[0].offsetHeight) / 2, behavior });

  const sheet = $("#sheet");
  const { top, bottom } = sheet.getBoundingClientRect();
  if (top < 62 || bottom > innerHeight) sheet.scrollIntoView({ block: "start", behavior });
  for (const row of rows) {
    row.classList.remove("flash");
    void row.offsetWidth;
    row.classList.add("flash");
  }
}

export function setUpSheet() {
  $("#sheet-scroll").addEventListener("scroll", () => closeNote());
  // Beside the results the sheet stays put while the page scrolls, so the note would drift off its word.
  addEventListener("scroll", () => matchMedia("(min-width: 980px)").matches && closeNote());
  document.addEventListener("click", (event) => {
    if (note && !note.node.contains(event.target) && !event.target.closest("mark.t")) closeNote();
  });
  document.addEventListener("keydown", (event) => event.key === "Escape" && closeNote(true));
}
