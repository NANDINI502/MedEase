// Reports the person chose to keep. They live only in this browser and are never sent anywhere.
const REPORTS = "medease-reports-1";
const LANGUAGE = "medease-language";

// Storage can be blocked or full, and the page has to work without it.
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function load() {
  try {
    return JSON.parse(read(REPORTS)) ?? [];
  } catch {
    return [];
  }
}

const keep = (reports) => write(REPORTS, JSON.stringify(reports));

/** Every saved report, newest first: { text, title, person, date, medicines, explained }. */
export const savedReports = () => load().sort((a, b) => b.date.localeCompare(a.date));

export const findSaved = (text) => load().find((report) => report.text === text);

/** Save a report, in place of an older copy of the same text. Returns false when there is no room. */
export const saveReport = (report) => keep([...load().filter((other) => other.text !== report.text), report]);

/** Add an explanation in one more language, or of one more part, to a report that is saved. */
export function keepExplanation(text, key, explanation) {
  const reports = load();
  const report = reports.find((other) => other.text === text);
  if (!report) return;
  report.explained[key] = explanation;
  keep(reports);
}

export const removeReport = (text) => keep(load().filter((report) => report.text !== text));

export const removeAllReports = () => keep([]);

export const savedLanguage = () => read(LANGUAGE);

export const keepLanguage = (language) => write(LANGUAGE, language);
