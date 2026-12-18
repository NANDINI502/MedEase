// Who the report is about, read from its own lines. Anything not printed there is left out.
const START = "(?:^|\\s{3,})";
const REST = "\\s*:\\s*(.+?)(?=\\s{3,}|$)";
const FIELDS = [
  new RegExp(`${START}(?:patient(?:'s)?\\s+)?name${REST}`, "i"),
  new RegExp(`${START}age(?:\\s*/\\s*(?:sex|gender))?${REST}`, "i"),
  new RegExp(`${START}(?:(?:report(?:ed)?|collect(?:ed|ion)|sample)\\s+)?(?:date|on)${REST}`, "i"),
];

function find(field, lines) {
  for (const line of lines.slice(0, 12)) {
    const found = field.exec(line);
    if (found) return found[1].slice(0, 40);
  }
  return "";
}

export const patientName = (lines) => find(FIELDS[0], lines);

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** The printed date as YYYY-MM-DD, or "" when there is none. Indian reports put the day first. */
export function reportDate(lines) {
  const printed = find(FIELDS[2], lines);
  const [, day, month, year] = /^(\d{1,2})[-/. ]+(\d{1,2}|[a-z]{3})[a-z]*[-/., ]+(\d{4})\b/i.exec(printed) ?? [];
  const number = /\d/.test(month) ? Number(month) : MONTHS.indexOf(month?.toLowerCase()) + 1;
  if (!number || number > 12 || day < 1 || day > 31) return "";
  return `${year}-${String(number).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export const patientLine = (lines) =>
  FIELDS.map((field) => find(field, lines))
    .filter(Boolean)
    .join(" · ");
