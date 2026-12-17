import { $, h, reducedMotion } from "./dom.js";

const wide = matchMedia("(min-width: 900px)");
const lists = () => [$("#report"), $("#sheet-report")];
let opener = null;

export function showReport(lines) {
  for (const list of lists()) {
    list.replaceChildren(
      ...lines.map((line, index) =>
        h(
          "li",
          { "data-line": index + 1 },
          h("span", { class: "number" }, String(index + 1)),
          h("span", { class: "text" }, line),
        ),
      ),
    );
  }
}

export function clearHighlight() {
  for (const node of document.querySelectorAll(".report li.hl")) node.classList.remove("hl");
  for (const node of document.querySelectorAll("[data-cites][aria-pressed='true']")) {
    node.setAttribute("aria-pressed", "false");
  }
}

/** Light up the source lines of the tapped control, and bring them into view. */
export function highlight(numbers, control) {
  clearHighlight();
  control?.setAttribute("aria-pressed", "true");
  const useSheet = !wide.matches;
  const list = useSheet ? $("#sheet-report") : $("#report");
  if (useSheet) {
    opener = control;
    $("#sheet").showModal();
  }
  const rows = numbers.map((number) => list.querySelector(`[data-line="${number}"]`)).filter(Boolean);
  if (!rows.length) return;
  const box = list.parentElement;
  const offset = rows[0].getBoundingClientRect().top - box.getBoundingClientRect().top;
  box.scrollTo({
    top: box.scrollTop + offset - box.clientHeight / 3,
    behavior: reducedMotion() ? "auto" : "smooth",
  });
  void list.offsetWidth;
  for (const row of rows) row.classList.add("hl");
}

export function openSheet(control) {
  opener = control;
  $("#sheet").showModal();
}

export function setUpSheet() {
  const sheet = $("#sheet");
  $("#sheet-close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) sheet.close();
  });
  sheet.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const stops = [$("#sheet-close"), $("#sheet-scroll")];
    const next = stops.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
    stops[(next + stops.length) % stops.length].focus();
    event.preventDefault();
  });
  sheet.addEventListener("close", () => opener?.focus());
  $("#sheet-scroll").tabIndex = 0;
  $("#report-scroll").tabIndex = 0;
  wide.addEventListener("change", () => sheet.open && sheet.close());
}
