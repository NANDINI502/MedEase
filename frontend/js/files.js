// Turn a chosen file into text. Photos and scans stop at a page where the person checks what was read.
import * as api from "./api.js";
import { capture, resetCapture, reviewedText } from "./capture.js";
import { $, toLines } from "./dom.js";
import { t } from "./i18n.js";
import { stopSpeaking } from "./listen.js";
import { currentView, show } from "./view.js";

const MAX_UPLOAD = 4 * 1024 * 1024;
const PHOTO = ["jpg", "jpeg", "png"];

// Starting again, or going back, makes the file being read stale.
let run = 0;
let finishReview = null;

const isPhoto = (file, extension) => PHOTO.includes(extension) || ["image/jpeg", "image/png"].includes(file.type);

/** Stop reading, and leave the page where a photo is checked. */
export function cancelReading() {
  run += 1;
  finishReview?.(null);
  finishReview = null;
  resetCapture();
  if (currentView() === "check") show("workspace");
}

async function readImage(file, isPdf, confirmKey) {
  const current = run;
  stopSpeaking();
  $("#confirm-text").dataset.i18n = confirmKey;
  $("#confirm-text").textContent = t(confirmKey);
  show("check", "#check-heading");
  let result;
  try {
    const readable = await capture(file, isPdf);
    if (current !== run) return null;
    result = readable
      ? await new Promise((resolve) => (finishReview = resolve))
      : { problem: "hard_photo" };
  } catch (error) {
    result = { problem: error.code === "reader_failed" ? error.code : isPdf ? "unreadable_file" : "hard_photo" };
  }
  if (current !== run) return null;
  cancelReading();
  return result;
}

/**
 * Read a file. Resolves { text } or { problem }, or null when it was cancelled.
 * `confirmKey` names the words on the button that accepts the text of a photo.
 */
export async function readFile(file, confirmKey) {
  cancelReading();
  const current = run;
  const extension = file.name.split(".").pop().toLowerCase();
  if (isPhoto(file, extension)) return readImage(file, false, confirmKey);
  if (!["pdf", "txt"].includes(extension)) return { problem: "wrong_type" };
  if (file.size > MAX_UPLOAD) return { problem: "too_large" };
  const body = await api.extract(file);
  if (current !== run) return null;
  if (body.error) return { problem: body.error };
  return body.scanned ? readImage(file, true, confirmKey) : { text: body.text };
}

export function setUpFiles() {
  $("#check-back").addEventListener("click", cancelReading);
  $("#confirm-text").addEventListener("click", () => {
    const text = reviewedText();
    finishReview?.(toLines(text).length ? { text } : { problem: "empty" });
  });
}
