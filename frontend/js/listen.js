import { h } from "./dom.js";
import { t } from "./i18n.js";

const synth = window.speechSynthesis;
let playing = null;

function voiceFor(language) {
  const wanted = language === "hi" ? "hi-IN" : "en-IN";
  const voices = synth?.getVoices() ?? [];
  const tag = (voice) => voice.lang.replace("_", "-").toLowerCase();
  return (
    voices.find((voice) => tag(voice) === wanted.toLowerCase()) ??
    voices.find((voice) => tag(voice).startsWith(wanted.slice(0, 2)))
  );
}

export function stopSpeaking() {
  synth?.cancel();
  playing?.reset();
  playing = null;
}

/** A button that reads the text of one section, hidden while no voice can read it. */
export function listenButton(language, texts) {
  const button = h("button", { type: "button", class: "button quiet listen", hidden: !voiceFor(language) }, t("listen"));
  button.reset = () => (button.textContent = t("listen"));
  button.addEventListener("click", () => {
    const wasPlaying = playing === button;
    stopSpeaking();
    if (wasPlaying) return;
    const speech = new SpeechSynthesisUtterance(texts.join(" "));
    speech.voice = voiceFor(language);
    speech.lang = speech.voice.lang;
    speech.onend = () => playing === button && stopSpeaking();
    playing = button;
    button.textContent = t("stop");
    synth.speak(speech);
  });
  synth?.addEventListener("voiceschanged", () => (button.hidden = !voiceFor(language)));
  return button;
}
