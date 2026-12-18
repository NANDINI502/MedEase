// Which page is on screen, and the buttons that jump between its sections.
import { $, h, reducedMotion } from "./dom.js";
import { t } from "./i18n.js";

const VIEWS = ["workspace", "check", "parts", "saved"];

export const currentView = () => document.body.dataset.view;

export function show(view, focus) {
  document.body.dataset.view = view;
  for (const id of VIEWS) $(`#${id}`).hidden = id !== view;
  if (focus) {
    scrollTo(0, 0);
    $(focus).focus({ preventScroll: true });
  }
}

const SECTIONS = {
  nav_report: "#sheet",
  nav_short: "#card-short",
  nav_results: "#card-results",
  nav_words: "#card-words",
  nav_doctor: "#card-doctor",
  nav_compare: "#compare",
  nav_ask: "#ask",
};

/** Offer a button for each section that is on the page. */
export function showNav() {
  const found = Object.entries(SECTIONS).filter(([, selector]) => $(selector) && !$(selector).hidden);
  const jump = (selector) => $(selector).scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
  $("#jump").replaceChildren(
    ...found.map(([label, selector]) => h("button", { type: "button", onclick: () => jump(selector) }, t(label))),
  );
  $("#jump").hidden = false;
}

export const hideNav = () => ($("#jump").hidden = true);
