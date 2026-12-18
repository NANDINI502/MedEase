// Speak a question instead of typing it. The words land in the box, to be checked before they are asked.
import { $, toast } from "./dom.js";
import { language, LANGUAGES, t } from "./i18n.js";
import { stopSpeaking } from "./listen.js";

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
let listening = null;

function label() {
  const key = listening ? "stopSpeakingQuestion" : "speakQuestion";
  const button = $("#speak");
  button.dataset.i18nLabel = key;
  button.setAttribute("aria-label", t(key));
  button.setAttribute("aria-pressed", String(listening !== null));
}

export function stopDictation() {
  const recognition = listening;
  listening = null;
  recognition?.abort();
  label();
}

function start() {
  stopSpeaking();
  const recognition = new Recognition();
  recognition.lang = LANGUAGES[language()].hears;
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    if (recognition !== listening) return;
    $("#question").value = [...event.results].map((result) => result[0].transcript).join("").slice(0, 500);
  };
  recognition.onerror = () => recognition === listening && toast(t("voiceFailed"));
  recognition.onend = () => {
    if (recognition !== listening) return;
    listening = null;
    label();
    $("#question").focus();
  };
  listening = recognition;
  label();
  recognition.start();
}

/** Show the microphone only in browsers that can turn speech into text. */
export function setUpDictation() {
  if (!Recognition) return;
  $("#speak").hidden = false;
  $("#voice-notice").hidden = false;
  $("#speak").addEventListener("click", () => (listening ? listening.stop() : start()));
}
