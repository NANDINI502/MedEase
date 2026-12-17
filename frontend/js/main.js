import * as api from "./api.js";
import { relabelAsk, setUpAsk, setUrgentPattern, showSuggestions, startAsking, stopAsking } from "./ask.js";
import { capture, relabelReview, resetCapture, reviewedText, setUpZoom } from "./capture.js";
import { $, h, toLines } from "./dom.js";
import { language, setLanguage, t } from "./i18n.js";
import { stopSpeaking } from "./listen.js";
import { buildSheet } from "./print.js";
import { problemBox } from "./problem.js";
import { openSheet, setUpSheet, showReport } from "./report.js";
import { renderResult } from "./results.js";

const MAX_UPLOAD = 4 * 1024 * 1024;
const VIEWS = ["start", "check", "parts", "workspace"];

const fresh = () => ({ samples: [], parts: null, part: 0, text: "", data: null, dataLanguage: null });
let state = fresh();
// Each new report or language change makes older replies stale.
let request = 0;
let startProblem = null;

function show(view, focus) {
  document.body.dataset.view = view;
  for (const id of VIEWS) $(`#${id}`).hidden = id !== view;
  $("#start-over").hidden = view === "start";
  if (focus) {
    scrollTo(0, 0);
    $(focus)?.focus({ preventScroll: true });
  }
}

function showStartProblem(code) {
  startProblem = code;
  $("#start-message").replaceChildren(...(code ? [problemBox(code)] : []));
}

function backToStart(code) {
  request += 1;
  stopSpeaking();
  stopAsking();
  resetCapture();
  state = { ...fresh(), samples: state.samples };
  show("start", "#headline");
  showStartProblem(code ?? null);
  if (code) $("#start-message").scrollIntoView({ block: "center" });
}

function renderSamples() {
  $("#samples").replaceChildren(
    ...state.samples.map((sample) =>
      h(
        "li",
        {},
        h(
          "button",
          { type: "button", "data-sample": sample.id, onclick: () => startReport(sample.text) },
          t(`sample_${sample.id}`),
        ),
      ),
    ),
  );
}

async function loadSamples() {
  const body = await api.getSamples();
  if (body.error) {
    $("#samples").setAttribute("aria-busy", "false");
    $("#samples").replaceChildren(h("li", { class: "sample-empty" }, t("samplesUnavailable")));
    return showStartProblem("failed");
  }
  state.samples = body.samples;
  $("#samples").setAttribute("aria-busy", "false");
  setUrgentPattern(body.urgent_pattern);
  renderSamples();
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

function startReport(text) {
  if (!toLines(text).length) return showStartProblem("empty");
  showStartProblem(null);
  state.parts = null;
  explain(text);
}

function choosePart(index) {
  state.part = index;
  explain(state.parts[index]);
}

/** Show the report at once, then fill in the checked explanation. */
function explain(text) {
  state.text = text;
  state.data = null;
  stopSpeaking();
  stopAsking();
  showReport(toLines(text));
  $("#result").replaceChildren();
  $("#result-title").textContent = state.parts ? t("partN", { n: state.part + 1 }) : t("originalReport");
  $("#workspace").dataset.state = "reading";
  show("workspace", "#result-title");
  load();
}

async function load() {
  const current = ++request;
  const wanted = language();
  $("#status").textContent = t("reading");
  $("#problem").replaceChildren();
  $("#result").classList.add("pending");
  const body = await api.analyze(state.text, wanted);
  if (current !== request) return;
  $("#status").textContent = "";
  $("#result").classList.remove("pending");

  if (body.parts) {
    state.parts = body.parts;
    renderParts();
    return show("parts", "#parts-heading");
  }
  if (body.error) {
    const edit = h("button", { type: "button", class: "button", onclick: editText }, t("editText"));
    $("#problem").replaceChildren(problemBox(body.error, body.retry_after, load, edit));
    return;
  }
  const first = !state.data;
  state.data = body;
  state.dataLanguage = wanted;
  $("#workspace").dataset.state = "done";
  showReport(body.lines);
  if (first) startAsking(state.text, Boolean(state.parts));
  renderData();
  showSuggestions(body.suggested_questions, wanted);
}

function renderData() {
  const { data } = state;
  stopSpeaking();
  $("#result-title").textContent = data.title || t("yourReport");
  const nodes = [];
  if (state.parts) {
    const total = state.parts.length;
    nodes.push(h("p", { class: "note" }, t("partCovers", { n: state.part + 1, total })));
  }
  const see = h("button", { type: "button", class: "button see-report", onclick: (e) => openSheet(e.target) }, t("seeReport"));
  nodes.push(see, ...renderResult(data, state.dataLanguage));
  if (state.parts) {
    const more = [];
    if (state.part + 1 < state.parts.length) {
      more.push(h("button", { type: "button", class: "button primary", onclick: () => choosePart(state.part + 1) }, t("nextPart")));
    }
    more.push(h("button", { type: "button", class: "button", onclick: () => show("parts", "#parts-heading") }, t("allParts")));
    nodes.push(h("div", { class: "section actions" }, more));
  }
  $("#result").replaceChildren(...nodes);
}

function editText() {
  const text = state.text;
  backToStart();
  $("#paste").value = text.replaceAll("\f", "\n");
  $("#paste").focus();
}

const extensionOf = (file) => file.name.split(".").pop().toLowerCase();

async function readImage(file, isPdf) {
  const current = ++request;
  show("check", "#check-heading");
  try {
    const readable = await capture(file, isPdf);
    if (current === request && readable === false) backToStart("hard_photo");
  } catch {
    if (current === request) backToStart(isPdf ? "unreadable_file" : "hard_photo");
  }
}

async function handleFile(file) {
  if (!file) return;
  showStartProblem(null);
  const extension = extensionOf(file);
  if (["jpg", "jpeg", "png"].includes(extension) || ["image/jpeg", "image/png"].includes(file.type)) {
    return readImage(file, false);
  }
  if (!["pdf", "txt"].includes(extension)) return showStartProblem("wrong_type");
  if (file.size > MAX_UPLOAD) return showStartProblem("too_large");

  const current = ++request;
  const hint = $("#start-message");
  hint.replaceChildren(h("p", { class: "status", role: "status" }, t("readingFile")));
  const body = await api.extract(file);
  if (current !== request) return;
  hint.replaceChildren();
  if (body.error) return showStartProblem(body.error);
  if (body.scanned) return readImage(file, true);
  $("#paste").value = body.lines.join("\n");
  startReport(body.text);
}

function changeLanguage(next) {
  if (next === language()) return;
  stopSpeaking();
  setLanguage(next);
  renderSamples();
  relabelAsk();
  relabelReview();
  showStartProblem(startProblem);
  if (state.parts) renderParts();
  if (document.body.dataset.view !== "workspace") return;
  if (state.data) renderData();
  load();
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

  const onStart = () => document.body.dataset.view === "start";
  addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    document.body.classList.toggle("dragging", onStart());
  });
  addEventListener("dragleave", (event) => {
    if (!event.relatedTarget) document.body.classList.remove("dragging");
  });
  addEventListener("drop", (event) => {
    document.body.classList.remove("dragging");
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (onStart()) handleFile(event.dataTransfer.files[0]);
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
$("#start-over").addEventListener("click", () => {
  $("#paste").value = "";
  backToStart();
});
$("#explain").addEventListener("click", () => startReport($("#paste").value));
$("#confirm-text").addEventListener("click", () => {
  const text = reviewedText();
  return text.trim() ? startReport(text) : backToStart("empty");
});
addEventListener("beforeprint", () => state.data && buildSheet(state.data, state.dataLanguage));
loadSamples();
