import * as api from "./api.js";
import { greet, setUpAsk, setUrgentPattern, showSuggestions, startAsking, stopAsking } from "./ask.js";
import { relabelReview, setUpZoom } from "./capture.js";
import { showCompare, startComparing } from "./compare.js";
import { $, h, toLines } from "./dom.js";
import { cancelReading, readFile, setUpFiles } from "./files.js";
import { showHero } from "./hero.js";
import { language, LANGUAGES, setLanguage, t } from "./i18n.js";
import { stopSpeaking } from "./listen.js";
import { medicineCard } from "./medicines.js";
import { patientLine, patientName } from "./patient.js";
import { buildSheet } from "./print.js";
import { problemBox } from "./problem.js";
import { closeNote, labelSheet, setUpSheet, showReport } from "./report.js";
import { renderResult, settleRanges } from "./results.js";
import { renderSavedReports, saveControl, setUpSaved, showDate } from "./saved.js";
import { findSaved, keepExplanation, keepLanguage, savedLanguage, savedReports } from "./store.js";
import { currentView, hideNav, show, showNav } from "./view.js";

const MOST_OFFERS = 3;

const state = { samples: [], parts: null, part: 0, whole: "", text: "", data: null, dataLanguage: null };
// Each new report or language change makes older replies stale.
let request = 0;
let startProblem = null;

const writing = () => !$("#compose").hidden;
const sampleOf = (text) => state.samples.find((sample) => sample.text === text);

function showStartProblem(code) {
  startProblem = code;
  $("#start-message").replaceChildren(...(code ? [problemBox(code)] : []));
  if (code) $("#start-message").scrollIntoView({ block: "center" });
}

function modeOf(data) {
  if (!data) return "ready";
  if (data.medicines) return "medicines";
  return data.saved ? "sample" : "live";
}

function relabel() {
  const reading = $("#workspace").dataset.state === "reading";
  labelSheet(writing() ? "write" : reading ? "reading" : "ready", state.data?.words?.length > 0);
  const patient = patientLine(toLines(state.text));
  const mode = modeOf(state.data);
  for (const node of document.querySelectorAll(".patient")) node.textContent = patient;
  for (const node of document.querySelectorAll(".mode")) {
    node.textContent = t(`mode_${mode}`);
    node.dataset.mode = mode;
  }
}

/** Swap the sheet between the report and a box to write in. */
function setWriting(on) {
  closeNote();
  $("#compose").hidden = !on;
  $("#rest").hidden = on;
  $("#paste").hidden = !on;
  $("#sheet-scroll").hidden = on;
  $("#back-to-report").hidden = !state.text;
  showStartProblem(null);
  relabel();
}

/** Open the text box. Leave out `text` to keep what is already typed there. */
function write(text) {
  cancelReading();
  show("workspace");
  setWriting(true);
  if (text !== undefined) $("#paste").value = text.replaceAll("\f", "\n");
  $("#sheet").scrollIntoView({ block: "start" });
  $("#paste").focus({ preventScroll: true });
}

function renderSamples() {
  $("#samples").replaceChildren(
    ...(state.samples.length
      ? [
          h("span", { class: "soft" }, t("useSample")),
          ...state.samples.map((sample) =>
            h(
              "button",
              { type: "button", class: "link", "data-sample": sample.id, onclick: () => startReport(sample.text) },
              t(`sample_${sample.id}`),
            ),
          ),
        ]
      : [h("p", { class: "soft" }, t("samplesUnavailable"))]),
  );
}

async function loadSamples() {
  const body = await api.getSamples();
  state.samples = body.samples ?? [];
  if (!body.error) setUrgentPattern(body.urgent_pattern);
  renderSamples();
  // The page opens on a sample report, unless something else was started meanwhile.
  if (state.text || writing() || currentView() !== "workspace") return;
  if (state.samples.length) startReport(state.samples[0].text, false);
  else setWriting(true);
}

function renderParts() {
  $("#part-list").replaceChildren(
    ...state.parts.map((part, index) =>
      h(
        "li",
        {},
        h(
          "button",
          { type: "button", onclick: () => choosePart(index) },
          t("partN", { n: index + 1 }),
          h("small", { lang: "en" }, toLines(part)[0].slice(0, 60)),
        ),
      ),
    ),
  );
}

/** Older reports to compare with in one tap: the sample's own, saved ones, or the one opened before. */
function earlierReports(text) {
  const current = findSaved(text);
  const person = (current?.person ?? patientName(toLines(text))).toLowerCase();
  const others = savedReports().filter(
    (report) => report.text !== text && !report.medicines && (!current || report.date <= current.date),
  );
  const same = others.filter((report) => report.person.toLowerCase() === person);
  const saved = (same.length ? same : others).slice(0, MOST_OFFERS);
  const opened = state.data?.saved === false && state.whole !== text && !findSaved(state.whole) ? state.whole : null;
  return [
    { key: "earlierSample", text: sampleOf(text)?.earlier },
    ...saved.map((report) => ({
      key: "earlierSaved",
      values: () => ({ title: report.title, date: showDate(report.date) }),
      text: report.text,
    })),
    { key: "earlierOpened", text: opened },
  ];
}

function startReport(text, focus = true) {
  if (!toLines(text).length) return showStartProblem("empty");
  startComparing(text, earlierReports(text));
  state.parts = null;
  state.whole = text;
  explain(text, focus);
}

function choosePart(index) {
  state.part = index;
  explain(state.parts[index], true);
}

/** Show the report at once, then fill in the checked explanation. */
function explain(text, focus) {
  state.text = text;
  state.data = null;
  cancelReading();
  stopSpeaking();
  stopAsking();
  hideNav();
  $("#print-sheet").replaceChildren();
  $("#result").replaceChildren();
  $("#compare").hidden = true;
  showReport(toLines(text));
  showHero(text);
  show("workspace", focus && "#headline");
  setWriting(false);
  $("#sheet-scroll").scrollTop = 0;
  load();
  // On a phone the explanation appears below the sheet, so bring that place into view.
  if (focus && matchMedia("(max-width: 979px)").matches) $("#status").scrollIntoView({ block: "center" });
}

const explanationKey = () => `${language()}/${state.parts ? state.part : "whole"}`;

async function load() {
  const current = ++request;
  const wanted = language();
  const key = explanationKey();
  $("#workspace").dataset.state = "reading";
  $("#status").hidden = false;
  $("#status").textContent = t("reading");
  $("#problem").replaceChildren();
  $("#result").classList.add("pending");
  relabel();
  // A saved report keeps its explanations, so it opens without asking the server again.
  const body = findSaved(state.whole)?.explained[key] ?? (await api.analyze(state.text, wanted));
  if (current !== request) return;
  $("#workspace").dataset.state = "ready";
  $("#status").hidden = true;
  $("#result").classList.remove("pending");

  if (body.parts) {
    state.parts = body.parts;
    renderParts();
    relabel();
    return show("parts", "#parts-heading");
  }
  if (body.error) {
    const edit = h("button", { type: "button", class: "button", onclick: () => write(state.whole) }, t("editText"));
    $("#problem").replaceChildren(problemBox(body.error, body.retry_after, load, edit));
    return relabel();
  }
  const first = !state.data;
  state.data = body;
  state.dataLanguage = wanted;
  keepExplanation(state.whole, key, body);
  if (body.medicines) return renderData();

  // The model sometimes explains the same word twice.
  const terms = body.words.map((word) => word.term.toLowerCase());
  body.words = body.words.filter((_, index) => terms.indexOf(terms[index]) === index);
  showReport(body.lines, body.words, wanted);
  if (first) startAsking(state.text, Boolean(state.parts));
  renderData();
  showSuggestions(body.suggested_questions, wanted);
}

function partControls() {
  if (!state.parts) return null;
  const total = state.parts.length;
  return h(
    "div",
    { class: "block" },
    h("p", { class: "soft" }, t("partCovers", { n: state.part + 1, total })),
    h(
      "div",
      { class: "actions" },
      state.part + 1 < total &&
        h(
          "button",
          { type: "button", class: "button primary", onclick: () => choosePart(state.part + 1) },
          t("nextPart"),
        ),
      h("button", { type: "button", class: "button", onclick: allParts }, t("allParts")),
    ),
  );
}

function saveButton() {
  const { data } = state;
  const report = {
    text: state.whole,
    title: data.medicines ? t("sample_prescription") : data.title || t("yourReport"),
    medicines: Boolean(data.medicines),
    explained: { [explanationKey()]: data },
  };
  return saveControl(report, renderData);
}

function renderData() {
  const { data } = state;
  showHero(state.text, data, state.dataLanguage);
  const extra = [partControls(), saveButton()];
  stopSpeaking();
  $("#result").replaceChildren(
    ...(data.medicines ? [medicineCard(data, extra)] : renderResult(data, state.dataLanguage, extra)),
  );
  settleRanges();
  if (data.results?.length) showCompare(!state.parts);
  showNav();
  relabel();
}

function allParts() {
  stopSpeaking();
  show("parts", "#parts-heading");
}

async function openFile(file) {
  if (!file) return;
  setWriting(!state.text);
  $("#start-message").replaceChildren(h("p", { class: "soft" }, t("readingFile")));
  const result = await readFile(file, "confirmText");
  if (result?.text) return startReport(result.text);
  showStartProblem(result?.problem ?? null);
}

async function changeLanguage(next) {
  if (!(await setLanguage(next))) return;
  keepLanguage(next);
  closeNote();
  renderSamples();
  renderSavedReports();
  relabelReview();
  if (startProblem) showStartProblem(startProblem);
  if (state.parts) renderParts();
  if (state.data) renderData();
  else showHero(state.text);
  greet();
  relabel();
  // On the list of parts there is nothing to translate until one is chosen.
  if (state.text && (state.data || currentView() !== "parts")) load();
}

function setUpFileButtons() {
  for (const [button, input] of [["#choose-file", "#file"], ["#take-photo", "#camera"]]) {
    $(button).addEventListener("click", () => $(input).click());
    $(input).addEventListener("change", (event) => {
      const [file] = event.target.files;
      event.target.value = "";
      openFile(file);
    });
  }

  const canDrop = () => currentView() === "workspace";
  addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    document.body.classList.toggle("dragging", canDrop());
  });
  addEventListener("dragleave", (event) => {
    if (!event.relatedTarget) document.body.classList.remove("dragging");
  });
  addEventListener("drop", (event) => {
    document.body.classList.remove("dragging");
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (canDrop()) openFile(event.dataTransfer.files[0]);
  });
}

/** The language chosen last time, or else the browser's own when we have it. */
function firstLanguage() {
  const wanted = savedLanguage() ?? navigator.language.slice(0, 2);
  return wanted in LANGUAGES ? wanted : "en";
}

await setLanguage(firstLanguage());
setUpAsk();
setUpSheet();
setUpZoom();
setUpFiles();
setUpFileButtons();
setUpSaved((text) => startReport(text));
$("#language").addEventListener("change", (event) => changeLanguage(event.target.value));
$("#write").addEventListener("click", () => write(""));
$("#back-to-report").addEventListener("click", () => setWriting(false));
$("#saved-back").addEventListener("click", () => {
  if (state.data) renderData();
  show("workspace", "#headline");
});
$("#parts-edit").addEventListener("click", () => write(state.whole));
$("#explain").addEventListener("click", () => startReport($("#paste").value));
showHero("");
addEventListener("beforeprint", () => state.data?.results && buildSheet(state.data, state.dataLanguage));
relabel();
loadSamples();
