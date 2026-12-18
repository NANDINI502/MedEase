import * as api from "./api.js";
import { setUpAsk, setUrgentPattern, showSuggestions, startAsking, stopAsking } from "./ask.js";
import { capture, relabelReview, resetCapture, reviewedText, setUpZoom } from "./capture.js";
import { $, h, toLines } from "./dom.js";
import { language, setLanguage, t } from "./i18n.js";
import { stopSpeaking } from "./listen.js";
import { patientLine } from "./patient.js";
import { buildSheet } from "./print.js";
import { problemBox } from "./problem.js";
import { closeNote, labelSheet, setUpSheet, showReport } from "./report.js";
import { renderResult, settleRanges } from "./results.js";

const MAX_UPLOAD = 4 * 1024 * 1024;
const VIEWS = ["workspace", "check", "parts"];

const state = { samples: [], parts: null, part: 0, whole: "", text: "", data: null, dataLanguage: null };
// Each new report or language change makes older replies stale. Files are counted apart,
// so that backing out of a photo does not drop an explanation that is still on its way.
let request = 0;
let fileRun = 0;
let startProblem = null;

const writing = () => !$("#compose").hidden;

function show(view, focus) {
  document.body.dataset.view = view;
  for (const id of VIEWS) $(`#${id}`).hidden = id !== view;
  if (focus) {
    scrollTo(0, 0);
    $(focus).focus({ preventScroll: true });
  }
}

function showStartProblem(code) {
  startProblem = code;
  $("#start-message").replaceChildren(...(code ? [problemBox(code)] : []));
}

function relabel() {
  const reading = $("#workspace").dataset.state === "reading";
  labelSheet(writing() ? "write" : reading ? "reading" : "ready", state.data?.words.length > 0);
  const patient = patientLine(toLines(state.text));
  const mode = !state.data ? "ready" : state.data.saved ? "sample" : "live";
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
  $("#use-own").hidden = on;
  $("#paste").hidden = !on;
  $("#sheet-scroll").hidden = on;
  $("#back-to-report").hidden = !state.text;
  showStartProblem(null);
  relabel();
}

/** Open the text box. Leave out `text` to keep what is already typed there. */
function write(text, code) {
  fileRun += 1;
  resetCapture();
  show("workspace");
  setWriting(true);
  if (text !== undefined) $("#paste").value = text.replaceAll("\f", "\n");
  showStartProblem(code ?? null);
  $("#sheet").scrollIntoView({ block: "start" });
  $("#paste").focus({ preventScroll: true });
}

function backToReport() {
  fileRun += 1;
  resetCapture();
  show("workspace");
  setWriting(!state.text);
  if (!writing()) $("#use-own").focus({ preventScroll: true });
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
  if (state.text || writing() || document.body.dataset.view !== "workspace") return;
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

function startReport(text, focus = true) {
  if (!toLines(text).length) return showStartProblem("empty");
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
  fileRun += 1;
  state.text = text;
  state.data = null;
  resetCapture();
  stopSpeaking();
  stopAsking();
  $("#print-sheet").replaceChildren();
  $("#result").replaceChildren();
  showReport(toLines(text));
  show("workspace", focus && "#headline");
  setWriting(false);
  $("#sheet-scroll").scrollTop = 0;
  load();
}

async function load() {
  const current = ++request;
  const wanted = language();
  $("#workspace").dataset.state = "reading";
  $("#status").hidden = false;
  $("#status").textContent = t("reading");
  $("#problem").replaceChildren();
  $("#result").classList.add("pending");
  relabel();
  const body = await api.analyze(state.text, wanted);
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
  // The model sometimes explains the same word twice.
  const terms = body.words.map((word) => word.term.toLowerCase());
  body.words = body.words.filter((_, index) => terms.indexOf(terms[index]) === index);
  state.data = body;
  state.dataLanguage = wanted;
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

function renderData() {
  stopSpeaking();
  $("#result").replaceChildren(...renderResult(state.data, state.dataLanguage, partControls()));
  settleRanges();
  relabel();
}

function allParts() {
  stopSpeaking();
  show("parts", "#parts-heading");
}

const extensionOf = (file) => file.name.split(".").pop().toLowerCase();

async function readImage(file, isPdf) {
  const current = ++fileRun;
  stopSpeaking();
  show("check", "#check-heading");
  try {
    const readable = await capture(file, isPdf);
    if (current === fileRun && readable === false) write(undefined, "hard_photo");
  } catch (error) {
    const code = error.code === "reader_failed" ? error.code : isPdf ? "unreadable_file" : "hard_photo";
    if (current === fileRun) write(undefined, code);
  }
}

async function handleFile(file) {
  if (!file) return;
  if (!writing()) setWriting(true);
  showStartProblem(null);
  const extension = extensionOf(file);
  if (["jpg", "jpeg", "png"].includes(extension) || ["image/jpeg", "image/png"].includes(file.type)) {
    return readImage(file, false);
  }
  if (!["pdf", "txt"].includes(extension)) return showStartProblem("wrong_type");
  if (file.size > MAX_UPLOAD) return showStartProblem("too_large");

  const current = ++fileRun;
  $("#start-message").replaceChildren(h("p", { class: "soft" }, t("readingFile")));
  const body = await api.extract(file);
  if (current !== fileRun) return;
  if (body.error) return showStartProblem(body.error);
  if (body.scanned) return readImage(file, true);
  startReport(body.text);
}

function changeLanguage(next) {
  if (next === language()) return;
  setLanguage(next);
  closeNote();
  renderSamples();
  relabelReview();
  if (startProblem) showStartProblem(startProblem);
  if (state.parts) renderParts();
  if (state.data) renderData();
  relabel();
  // On the list of parts there is nothing to translate until one is chosen.
  if (state.text && (state.data || document.body.dataset.view !== "parts")) load();
}

function setUpFiles() {
  for (const id of ["#file", "#camera"]) {
    $(id).addEventListener("change", (event) => {
      const [file] = event.target.files;
      event.target.value = "";
      handleFile(file);
    });
  }
  $("#choose-file").addEventListener("click", () => $("#file").click());
  $("#take-photo").addEventListener("click", () => $("#camera").click());

  const canDrop = () => document.body.dataset.view === "workspace";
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
    if (canDrop()) handleFile(event.dataTransfer.files[0]);
  });
}

setLanguage("en");
setUpAsk();
setUpSheet();
setUpZoom();
setUpFiles();
for (const button of document.querySelectorAll("[data-language]")) {
  button.addEventListener("click", () => changeLanguage(button.dataset.language));
}
$("#use-own").addEventListener("click", () => write(""));
$("#back-to-report").addEventListener("click", backToReport);
$("#check-back").addEventListener("click", backToReport);
$("#parts-edit").addEventListener("click", () => write(state.whole));
$("#explain").addEventListener("click", () => startReport($("#paste").value));
$("#confirm-text").addEventListener("click", () => {
  const text = reviewedText();
  return text.trim() ? startReport(text) : write("", "empty");
});
addEventListener("beforeprint", () => state.data && buildSheet(state.data, state.dataLanguage));
relabel();
loadSamples();
