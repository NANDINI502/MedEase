// Photos and scanned PDFs are read here, in the browser. The image is never uploaded.
import { $, h } from "./dom.js";
import { t } from "./i18n.js";
import { marksFor } from "./marks.js";

const MAX_PAGES = 5;
const MAX_EDGE = 2200;
const VENDOR = "/vendor";

let pages = [];
let urls = [];
let zoom = 100;
let run = 0;
let totalPages = 0;

const canvasOf = (width, height) => {
  const canvas = h("canvas", {});
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

async function photoPage(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = canvasOf(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

async function pdfPages(file) {
  const pdfjs = await import(`${VENDOR}/pdfjs/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${VENDOR}/pdfjs/pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: `${VENDOR}/pdfjs/wasm/`,
    isEvalSupported: false,
  });
  const document_ = await task.promise;
  const canvases = [];
  for (let number = 1; number <= Math.min(document_.numPages, MAX_PAGES); number += 1) {
    const page = await document_.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: MAX_EDGE / Math.max(base.width, base.height) });
    const canvas = canvasOf(Math.round(viewport.width), Math.round(viewport.height));
    await page.render({ canvas, viewport }).promise;
    canvases.push(canvas);
  }
  const total = document_.numPages;
  await task.destroy();
  return { canvases, total };
}

/** Start the reader. Its files are large, so a dropped download gets one more try. */
async function startReader(logger) {
  const { default: Tesseract } = await import(`${VENDOR}/tesseract/tesseract.esm.min.js`);
  const start = () =>
    new Promise((resolve, reject) => {
      // createWorker() never settles when a download fails. Only errorHandler hears about it.
      Tesseract.createWorker("eng", 1, {
        workerPath: `${VENDOR}/tesseract/worker.min.js`,
        corePath: `${VENDOR}/tesseract/core`,
        langPath: `${VENDOR}/tesseract/lang`,
        workerBlobURL: false,
        logger,
        errorHandler: reject,
      }).then(resolve, reject);
    });
  return start().catch(start);
}

async function read(canvases, progress) {
  let page = 0;
  const worker = await startReader(
    (event) => event.status === "recognizing text" && progress(page, event.progress),
  ).catch(() => {
    throw Object.assign(new Error("The reader did not load"), { code: "reader_failed" });
  });
  await worker.setParameters({ preserve_interword_spaces: "1" });
  const read_ = [];
  try {
    for (const canvas of canvases) {
      page += 1;
      progress(page, 0);
      const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
      const lines = (data.blocks ?? [])
        .flatMap((block) => block.paragraphs)
        .flatMap((paragraph) => paragraph.lines)
        .map((line) => {
          const numbers = line.words.filter((word) => /\d/.test(word.text));
          return {
            text: line.text.replace(/\s{3,}/g, "   ").trim(),
            confidence: Math.min(line.confidence, ...numbers.map((word) => word.confidence + 10)),
          };
        })
        .filter((line) => line.text);
      read_.push(lines);
    }
  } finally {
    await worker.terminate();
  }
  return read_;
}

function updateCount() {
  const count = document.querySelectorAll("#review-lines li.marked").length;
  $("#mark-count").textContent = count ? t("marks", { n: count }) : t("noMarks");
}

function refresh(item, line) {
  const marks = marksFor(line.text, line.confidence);
  item.classList.toggle("marked", marks.length > 0);
  $(".mark-reason", item).textContent = marks.map((mark) => t(`mark_${mark}`)).join(" ");
}

function renderLines() {
  let number = 0;
  const items = pages.flat().map((line) => {
    number += 1;
    const reason = h("p", { class: "mark-reason", id: `reason-${number}` });
    const field = h("textarea", {
      rows: 1,
      spellcheck: "false",
      lang: "en",
      "aria-label": t("lineN", { n: number }),
      "aria-describedby": reason.id,
    });
    field.value = line.text;
    const item = h("li", {}, field, reason);
    field.addEventListener("input", () => {
      line.text = field.value;
      line.confidence = null;
      refresh(item, line);
      updateCount();
    });
    refresh(item, line);
    return item;
  });
  $("#review-lines").replaceChildren(...items);
  updateCount();
  $("#ocr-pages").hidden = totalPages <= MAX_PAGES;
  $("#ocr-pages").textContent = t("morePages", { pages: totalPages });
}

export function relabelReview() {
  if (!$("#ocr-review").hidden && pages.length) renderLines();
}

export function resetCapture() {
  run += 1;
  pages = [];
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  $("#scan-frame").replaceChildren();
  $("#review-lines").replaceChildren();
}

const setZoom = (next) => {
  zoom = Math.min(300, Math.max(100, next));
  for (const image of document.querySelectorAll("#scan-frame img")) image.style.width = `${zoom}%`;
  $("#zoom-out").disabled = zoom === 100;
  $("#zoom-in").disabled = zoom === 300;
};

/** Read a photo or scan and show it beside its text. Resolves false when there is too little text. */
export async function capture(file, isPdf) {
  resetCapture();
  const current = run;
  const bar = $("#ocr-progress");
  const status = $("#ocr-status-text");
  $("#ocr-status").hidden = false;
  $("#ocr-review").hidden = true;
  status.textContent = t("preparingReader");
  bar.removeAttribute("value");

  const { canvases, total } = isPdf ? await pdfPages(file) : { canvases: [await photoPage(file)], total: 1 };
  const result = await read(canvases, (page, done) => {
    if (current !== run) return;
    bar.value = (page - 1 + done) / canvases.length;
    status.textContent = t("readingPage", { page, pages: canvases.length, percent: Math.round(done * 100) });
  });
  if (current !== run) return null;

  const letters = result.flat().map((line) => line.text).join("").replace(/[^A-Za-z0-9]/g, "");
  if (letters.length < 40) return false;
  pages = result;

  for (const canvas of canvases) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (current !== run) return null;
    const url = URL.createObjectURL(blob);
    urls.push(url);
    $("#scan-frame").append(h("img", { src: url, alt: t("yourImage") }));
  }
  setZoom(100);
  totalPages = total;
  $("#ocr-status").hidden = true;
  $("#ocr-review").hidden = false;
  renderLines();
  return true;
}

export function reviewedText() {
  const fields = [...document.querySelectorAll("#review-lines textarea")];
  let index = 0;
  return pages
    .map((lines) => lines.map(() => fields[index++].value.trim()).filter(Boolean).join("\n"))
    .join("\f");
}

export function setUpZoom() {
  $("#zoom-in").addEventListener("click", () => setZoom(zoom + 50));
  $("#zoom-out").addEventListener("click", () => setZoom(zoom - 50));
}
