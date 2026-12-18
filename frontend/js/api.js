import { $ } from "./dom.js";

const CODE_KEY = "medease-demo-code";

async function send(path, options) {
  const headers = { ...options.headers };
  const code = sessionStorage.getItem(CODE_KEY);
  if (code) headers["X-Demo-Code"] = encodeURIComponent(code);
  try {
    const response = await fetch(path, { ...options, headers, signal: AbortSignal.timeout(100_000) });
    const body = await response.json();
    if (response.ok) return body;
    return { ...body, error: body.error ?? "failed" };
  } catch {
    return { error: "failed" };
  }
}

function askForCode(wrong) {
  const dialog = $("#code");
  $("#code-error").hidden = !wrong;
  $("#code-input").value = "";
  dialog.returnValue = "";
  dialog.showModal();
  $("#code-input").focus();
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "ok" ? $("#code-input").value : null),
      { once: true },
    );
  });
}

async function request(path, options) {
  let result = await send(path, options);
  while (result.error === "demo_code") {
    const code = await askForCode(sessionStorage.getItem(CODE_KEY) !== null);
    if (!code) break;
    sessionStorage.setItem(CODE_KEY, code);
    result = await send(path, options);
  }
  return result;
}

const post = (path, body) =>
  request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const getSamples = () => request("/api/samples", {});
export const analyze = (text, language) => post("/api/analyze", { text, language });
export const compare = (before, now) => post("/api/compare", { before, now });
export const ask = (body) => post("/api/ask", body);

export function extract(file) {
  const form = new FormData();
  form.append("file", file);
  return request("/api/extract", { method: "POST", body: form });
}
