import { h } from "./dom.js";
import { t } from "./i18n.js";

/** One error message, with a countdown when the server asks us to wait. */
export function problemBox(code, retryAfter, retry, ...extra) {
  const message = h("p", {});
  const again = retry && code !== "daily_limit" && h("button", { type: "button", class: "button primary", onclick: retry }, t("retry"));
  const actions = [again, ...extra].filter(Boolean);
  const box = h("div", { class: "problem", role: "alert" }, message, actions.length > 0 && h("div", { class: "actions" }, actions));

  if (code !== "rate_limit") {
    message.textContent = t(`error_${code}`);
    return box;
  }
  let left = retryAfter ?? 60;
  const tick = () => {
    message.textContent = left > 0 ? t("error_rate_limit", { n: left }) : t("error_rate_over");
    if (again) again.disabled = left > 0;
    if (left > 0) {
      left -= 1;
      setTimeout(tick, 1000);
    }
  };
  tick();
  return box;
}
