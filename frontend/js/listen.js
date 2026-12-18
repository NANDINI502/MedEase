import { $, h } from "./dom.js";
import { LANGUAGES, t } from "./i18n.js";

const synth = window.speechSynthesis;
let playing = null;
// Browsers report the end of cancelled speech late, so each press gets its own number.
let turn = 0;

function voiceFor(language) {
  const wanted = LANGUAGES[language].reads;
  const voices = synth?.getVoices() ?? [];
  const tag = (voice) => voice.lang.replace("_", "-").toLowerCase();
  return (
    voices.find((voice) => tag(voice) === wanted.toLowerCase()) ??
    voices.find((voice) => tag(voice).startsWith(wanted.slice(0, 2)))
  );
}

export function stopSpeaking() {
  const button = playing;
  playing = null;
  turn += 1;
  synth?.cancel();
  button?.reset();
}

/** A button that reads the text of one section, hidden while no voice can read it. */
export function listenButton(language, texts) {
  const button = h("button", { type: "button", class: "listen", hidden: !voiceFor(language) }, $("#speaker").content.cloneNode(true));
  const label = (key) => {
    button.setAttribute("aria-label", t(key));
    button.title = t(key);
    button.setAttribute("aria-pressed", String(key === "stop"));
  };
  button.reset = () => label("listen");
  button.reset();
  button.addEventListener("click", () => {
    const wasPlaying = playing === button;
    stopSpeaking();
    if (wasPlaying) return;
    const voice = voiceFor(language);
    if (!voice) return;
    const current = turn;
    const finish = () => current === turn && stopSpeaking();
    playing = button;
    label("stop");
    // One sentence at a time: Chrome cuts off a single long speech part-way through.
    texts.forEach((text, index) => {
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.onerror = finish;
      if (index === texts.length - 1) speech.onend = finish;
      synth.speak(speech);
    });
  });
  button.showIfReadable = () => (button.hidden = !voiceFor(language));
  return button;
}

synth?.addEventListener("voiceschanged", () => {
  for (const button of document.querySelectorAll(".listen")) button.showIfReadable();
});
