// `tag` is the HTML language, `reads` the voice that reads aloud, `hears` the language spoken to the microphone.
export const LANGUAGES = {
  en: { tag: "en", reads: "en-IN", hears: "en-IN" },
  hi: { tag: "hi", reads: "hi-IN", hears: "hi-IN" },
  hinglish: { tag: "hi-Latn", reads: "en-IN", hears: "hi-IN" },
  mr: { tag: "mr", reads: "mr-IN", hears: "mr-IN" },
  ta: { tag: "ta", reads: "ta-IN", hears: "ta-IN" },
  bn: { tag: "bn", reads: "bn-IN", hears: "bn-IN" },
};

export const HTML_LANG = Object.fromEntries(Object.entries(LANGUAGES).map(([code, { tag }]) => [code, tag]));

let current = null;
let wanted = null;
let strings = {};

export const language = () => current;

export function t(key, values = {}) {
  return strings[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

/** Load a language and relabel the page. Resolves false when another was chosen meanwhile, or it did not load. */
export async function setLanguage(next) {
  wanted = next;
  const module = await import(`./lang/${next}.js`).catch(() => null);
  if (wanted !== next) return false;
  if (module) {
    strings = module.default;
    current = next;
  }
  document.querySelector("#language").value = current;
  if (!module) return false;
  document.documentElement.lang = HTML_LANG[next];
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  }
  for (const node of document.querySelectorAll("[data-i18n-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nLabel));
  }
  return true;
}
