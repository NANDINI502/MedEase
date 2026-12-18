// Who the report is about, read from its own lines. Anything not printed there is left out.
const START = "(?:^|\\s{3,})";
const REST = "\\s*:\\s*(.+?)(?=\\s{3,}|$)";
const FIELDS = [
  new RegExp(`${START}(?:patient(?:'s)?\\s+)?name${REST}`, "i"),
  new RegExp(`${START}age(?:\\s*/\\s*(?:sex|gender))?${REST}`, "i"),
  new RegExp(`${START}(?:(?:report(?:ed)?|collect(?:ed|ion)|sample)\\s+)?(?:date|on)${REST}`, "i"),
];

export function patientLine(lines) {
  return FIELDS.map((field) => {
    for (const line of lines.slice(0, 12)) {
      const found = field.exec(line);
      if (found) return found[1].slice(0, 40);
    }
    return "";
  })
    .filter(Boolean)
    .join(" · ");
}
