import test from "node:test";
import assert from "node:assert/strict";
import { buildIEP, ageAt, period, signRows } from "../src/iep-model.js";
import { blocks, asRTF } from "../src/iep-export.js";
import { iepAreas, periodError } from "../shared.js";

const common = { student: 8, year: 2026, date: "2026-04-10" };
const child = {
  id: 8,
  year: 2026,
  name: "Example",
  grade: "Grade 4",
  section: "A",
  admissionDate: "2020-04-06",
  dob: "2016-05-19",
  teacher: "1",
  educator: "2",
  coordinator: "3",
  guardian: "Example guardian",
  medical: "PRIVATE",
};
const people = ["Class teacher", "Educator", "Coordinator"].map((name, i) => ({
  id: i + 1,
  name,
}));
const plan = {
  ...common,
  kind: "IEPPeriod",
  uid: "p",
  longStart: "2026-04-01",
  longEnd: "2027-03-31",
  shortStart: "2026-10-01",
  shortEnd: "2026-12-31",
  cadence: "Quarterly",
};
const base = {
  ...common,
  kind: "Assessment",
  stage: "Baseline",
  uid: "a",
  domain: "Literacy",
  skill: "Write words",
  measure: "Percentage accuracy",
  score: "35",
  strengths: "Recognises sounds",
  evaluationMethod: "Word sample",
};
const goal = {
  ...common,
  kind: "IEP",
  uid: "g",
  baseline: "a",
  skill: base.skill,
  domain: base.domain,
  area: "Spelling",
  status: "Approved",
  present: "Three words",
  longTerm: "Write independently",
  outcome: "Spell four words",
  review: "2026-12-31",
  criterion: "In two trials",
  progress: "In progress",
  strategy: "Letter tiles",
  accommodations: "Typing",
  findings: "Uses prompts",
};
const mid = {
  ...base,
  uid: "m",
  stage: "Midline",
  date: "2026-07-15",
  score: "55",
  acquired: "New words",
};
const session = {
  ...common,
  kind: "Session",
  attendance: "Present",
  uid: "s",
  goal: "g",
  setting: "Classroom",
  performance: "Uses tiles",
};
const model = (entries, options = {}) =>
  buildIEP({ child, people, entries, generated: "2026-12-01", ...options });
const output = (m) => JSON.stringify(blocks(m));

test("Inclusive calendar spans, age at report or school year end and date validation", () => {
  assert.match(period("2013-10-01", "2014-03-31"), /^6 months/);
  assert.match(period("2024-02-29", "2024-02-29"), /^1 day /);
  assert.equal(period("2025-02-29", "2025-03-01"), "");
  assert.equal(ageAt("2016-05-19", "2026-05-18"), "9 y 11 m");
  assert.equal(model([], { generated: "2028-01-01" }).ageDate, "2027-03-31");
  assert.equal(periodError(plan), undefined);
  assert.match(periodError({ ...plan, shortEnd: "2027-04-01" }), /within/);
  assert.match(periodError({ ...plan, shortEnd: "2026-02-29" }), /required/);
});
test("Template order, profile, manual sign-off, no unrelated data or unapproved changes", () => {
  const rows = [
    plan,
    base,
    goal,
    { ...goal, status: "Draft", outcome: "DRAFT" },
    { ...goal, uid: "x", year: 2025, outcome: "PRIVATE" },
    { ...goal, uid: "y", student: 7, outcome: "PRIVATE" },
    {
      ...common,
      uid: "n",
      kind: "Counselling",
      goal: "g",
      observations: "PRIVATE",
    },
  ];
  const m = model(rows);
  assert.deepEqual(
    m.areas.map((a) => a.name),
    iepAreas,
  );
  assert.equal(m.pending.length, 1);
  assert.equal(m.goals.length, 1);
  assert.deepEqual(m.issues, []);
  assert.equal(m.header[5][1], "2020");
  assert.deepEqual(
    signRows(m).map((r) => r.slice(1)),
    Array(3).fill(["", ""]),
  );
  assert.match(output(m), /Spell four words/);
  assert.doesNotMatch(output(m), /PRIVATE|DRAFT/);
  assert.match(output(model(rows, { mode: "working" })), /DRAFT/);
});
test("Only latest comparable evidence, explicitly linked current supports and attended sessions", () => {
  const accommodation = {
    ...common,
    kind: "Accommodation",
    uid: "support",
    goal: "g",
    status: "In use",
    strategy: "Keyboard",
  };
  const m = model([
    plan,
    goal,
    base,
    mid,
    { ...mid, seq: 2, uid: "m2", date: "2026-09-14", score: "62.5" },
    session,
    accommodation,
    { ...accommodation, uid: "b", status: "Recommended", strategy: "EXCLUDE" },
    {
      ...session,
      uid: "abs",
      attendance: "Absent",
      performance: "EXCLUDE",
      date: "2026-09-01",
    },
    { ...session, uid: "later", date: "2026-12-10", performance: "EXCLUDE" },
    {
      ...session,
      uid: "other",
      setting: "Natural environment",
      performance: "Transfers skill",
    },
  ]);
  assert.match(output(m), /\+27.5 percentage points/);
  assert.doesNotMatch(output(m), /EXCLUDE|55%/);
  for (const s of ["Keyboard", "Uses tiles", "Transfers skill", "New words"])
    assert.ok(output(m).includes(s));
});
test("Ambiguous, unlinked or incompatible evidence cannot produce a false gain", () => {
  const rows = [
    goal,
    base,
    { ...base, uid: "a2" },
    mid,
    { ...mid, uid: "m3", unit: "10", baseline: "a" },
  ];
  const m = model(rows);
  assert.match(m.issues.join(" "), /ambiguous follow-up omitted/);
  assert.match(m.issues.join(" "), /different measurement excluded/);
  assert.doesNotMatch(output(m), /percentage points/);
  assert.match(
    output(model([...rows, { ...mid, uid: "m4", baseline: "a", score: "30" }])),
    /-5 percentage points/,
  );
});
test("Working drafts, broad literacy, missing findings and additional areas", () => {
  const other = {
    ...goal,
    uid: "o",
    area: "Other area",
    customArea: "AAC",
    subarea: "Symbol choices",
  };
  const m = model([{ ...goal, area: "", findings: "" }, base, other], {
    includeEmpty: false,
  });
  assert.deepEqual(
    m.areas.map((a) => a.name),
    ["Literacy", "AAC"],
  );
  assert.match(m.issues.join(" "), /choose a specific literacy section/);
  assert.match(m.issues.join(" "), /evaluation findings/);
  assert.match(output(m), /Symbol choices/);
  assert.match(m.subtitle, /Incomplete/);
  assert.equal(model([{ ...goal, status: "In review" }]).goals.length, 0);
});
test("RTF retains Unicode, escapes commands and includes both tables", () => {
  const rtf = asRTF(model([plan, base, { ...goal, findings: "अ {one}\\two" }]));
  assert.ok(rtf.includes("\\u2309? \\{one\\}\\\\two"));
  assert.match(rtf, /\\trowd/);
  assert.match(rtf, /Short Term Goals/);
  assert.match(rtf, /Signature/);
});
