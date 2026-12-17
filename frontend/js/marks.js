// Hints for the review step. They point at lines to compare and never change a number.

const NUMBER = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
const RANGE = new RegExp(
  String.raw`(?<![\w./-])(${NUMBER})\s*[-–—]\s*(${NUMBER})(?![\w/-]|\.\d)|(<=|>=|<|>|≤|≥)\s*(${NUMBER})`,
);
const VALUE = new RegExp(String.raw`(?<![A-Za-z\d.,-])(${NUMBER})(?![\w.,-])`, "g");

const UNITS = new Set(
  `% g/dl g% gm/dl g/l mg/dl mg/l mg/24h ug/dl ug/ml ug/l ng/ml ng/dl ng/l pg pg/ml fl /ul /cumm cells/ul
  cells/cumm million/ul million/cumm mill/cumm mill/ul thou/ul thou/cumm lakh/cumm lakhs/cumm 10^3/ul 10^6/ul
  x10^3/ul x10^6/ul 10^9/l 10^12/l uiu/ml miu/l miu/ml iu/ml iu/l u/l u/ml au/ml mmol/l umol/l nmol/l pmol/l
  fmol/l meq/l mosm/kg mm/hr mm/1sthr mm mm/h cm mmhg bpm /hpf /lpf sec secs seconds ratio index
  ml/min ml/min/1.73m2 mg/g copies/ml`.split(/\s+/),
);

const toNumber = (text) => Number(text.replaceAll(",", ""));

export function marksFor(line, confidence) {
  const marks = [];
  if (confidence !== null && confidence < 70) marks.push("confidence");

  const range = RANGE.exec(line);
  if (!range) return marks;
  const [, from, to, operator, bound] = range;
  const low = from ? toNumber(from) : operator.includes(">") || operator === "≥" ? toNumber(bound) : null;
  const high = to ? toNumber(to) : low === null ? toNumber(bound) : null;
  if (low !== null && high !== null && low >= high) marks.push("order");

  const before = line.slice(0, range.index);
  const found = [...before.matchAll(VALUE)].at(-1);
  if (!found) return marks;
  const value = toNumber(found[1]);
  const tooHigh = high !== null && value >= high * 5;
  const tooLow = low !== null && value <= low / 5;
  if (tooHigh || tooLow) marks.push("far");

  const unit = before.slice(found.index + found[0].length).trim().replace(/^[HL*]\s+/, "");
  if (unit) {
    const known = unit.toLowerCase().replace(/[µμ]/g, "u").replace(/\s+/g, "");
    if (!UNITS.has(known)) marks.push("unit");
  }
  return marks;
}
