export const $ = (selector, root = document) => root.querySelector(selector);

/** Build an element. Strings always go in as text, never as markup. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name === "class") node.className = value;
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

/** Set CSS variables. The security policy blocks style attributes, so this uses the style object. */
export function vars(node, values) {
  for (const [name, value] of Object.entries(values)) node.style.setProperty(`--${name}`, value);
  return node;
}

export function toLines(text) {
  return text
    .split(/\r\n|[\r\n\f]/)
    .map((line) => line.replaceAll("\0", "").replace(/[ \t\u00a0]{3,}|\t/g, "   ").trim())
    .filter(Boolean);
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let hideToast;
export function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("on");
  clearTimeout(hideToast);
  hideToast = setTimeout(() => node.classList.remove("on"), 2200);
}
