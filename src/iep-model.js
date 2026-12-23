import {
  code,
  school,
  yearLabel,
  iepAreas,
  reportArea,
  validDay,
  today,
  latest,
} from "../shared.js";
const unique = (values) => [
  ...new Set(values.map((v) => v?.trim()).filter(Boolean)),
];
const join = (...xs) => unique(xs).join(" · ");
const calendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const fmt = (d) => (validDay(d) ? calendar.format(new Date(d)) : "");
export function ageAt(dob, date) {
  if (!validDay(dob) || !validDay(date) || date < dob) return "";
  const months =
    (+date.slice(0, 4) - +dob.slice(0, 4)) * 12 +
    (+date.slice(5, 7) - +dob.slice(5, 7)) -
    (date.slice(8) < dob.slice(8) ? 1 : 0);
  return Math.floor(months / 12) + " y " + (months % 12) + " m";
}
export function period(start, end) {
  if (!validDay(start) || !validDay(end) || end < start) return "";
  const a = new Date(start),
    b = new Date(Date.parse(end) + 86400000);
  const months =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    b.getUTCMonth() -
    a.getUTCMonth();
  const days = (b - a) / 86400000;
  const label =
    months > 0 && b.getUTCDate() === a.getUTCDate()
      ? months + (months === 1 ? " month" : " months")
      : days + (days === 1 ? " day" : " days");
  return label + " (" + fmt(start) + " – " + fmt(end) + ")";
}
export function scoreText(a) {
  if (a.measure === "Qualitative") return a.observations;
  if (a.score == null || a.score === "") return "";
  if (a.measure === "Percentage accuracy") return a.score + "%";
  if (a.measure === "Duration (minutes)") return a.score + " min";
  return [a.score, a.unit, a.measure].filter(Boolean).join(" ");
}
export const baselineText = (a) =>
  join(scoreText(a), a.level, a.support, a.observations);
function sectionFor(goal, base) {
  const source = goal.area ? goal : base || goal;
  const area = source.area;
  if (area === "Other area") return source.customArea?.trim() || goal.domain;
  if (area === "Use assessment domain") return goal.domain;
  return area || reportArea(goal.domain);
}
const last = (items) =>
  items
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq)
    .at(-1);
const mark = (label, text) => (text ? label + " — " + text : "");
const idLabel = (s) => s?.trim().toLowerCase();
function skillKey(a) {
  return JSON.stringify([a.domain, idLabel(a.skill), a.measure, a.unit || ""]);
}
export function buildIEP({
  child,
  entries,
  people,
  mode = "approved",
  includeEmpty = true,
  generated = today(),
}) {
  const rows = entries.filter(
    (r) => r.student === child.id && r.year === child.year,
  );
  const current = latest(rows);
  const goalRows = rows.filter((e) => e.kind === "IEP");
  const goals = latest(
    goalRows.filter((e) => mode === "working" || e.status === "Approved"),
  );
  const pending = latest(goalRows).filter((e) => e.status !== "Approved");
  const plan = current.find((e) => e.kind === "IEPPeriod");
  const y = child.year;
  const ageDate = generated > y + 1 + "-03-31" ? y + 1 + "-03-31" : generated;
  const staff = (key) => people.find((p) => p.id === Number(child[key]))?.name;
  const header = [
    ["School", school],
    ["Name", child.name],
    ["Age", ageAt(child.dob, ageDate)],
    ["Class", join(child.grade, child.section)],
    ["Class teacher", staff("teacher")],
    [
      "Year of enrolment",
      child.enrolmentYear || child.admissionDate?.slice(0, 4),
    ],
    ["Current year / date", join(yearLabel(y), fmt(generated))],
    ["Special Educator", staff("educator")],
    ["Review / Meeting", plan?.cadence],
    ["Parents / Guardians", child.guardian],
  ];
  const periods = [
    ["Long Term", period(plan?.longStart, plan?.longEnd)],
    ["Short Term", period(plan?.shortStart, plan?.shortEnd)],
  ];
  const team = [
    ["Parent", child.guardian],
    ["Academic Coordinator", staff("coordinator")],
    ["Special Educator", staff("educator")],
  ];
  const issues = [];
  const missing = [
    ...header,
    ...periods,
    ["Academic Coordinator", staff("coordinator")],
  ]
    .filter(([, v]) => !v?.trim())
    .map(([k]) => k);
  if (missing.length)
    issues.push(
      "Missing plan or profile details — " + missing.join(", ") + ".",
    );
  const assessments = current.filter((e) => e.kind === "Assessment");
  const byID = new Map(assessments.map((a) => [a.uid, a]));
  const bySkill = new Map(),
    linked = new Map(),
    byBaseline = new Map();
  function append(map, key, value) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  }
  for (const a of assessments) {
    append(bySkill, skillKey(a), a);
    if (a.baseline) append(byBaseline, a.baseline, a);
  }
  for (const r of current) if (r.goal) append(linked, r.goal, r);
  const groups = new Map();
  const bucket = (name) => {
    if (!groups.has(name))
      groups.set(name, {
        name,
        strengths: [],
        present: [],
        long: [],
        targets: [],
        strategies: [],
        supports: [],
        methods: [],
      });
    return groups.get(name);
  };
  iepAreas.forEach(bucket);
  for (const g of goals) {
    const base = byID.get(g.baseline);
    const name = sectionFor(g, base),
      section = bucket(name);
    const sub =
      g.subarea ||
      base?.subarea ||
      (["Receptive language", "Expressive language"].includes(g.domain)
        ? g.domain
        : "");
    const prefix = (text) => (sub && text ? sub + " — " + text : text);
    const strength = g.strengths?.trim() || base?.strengths;
    const present = g.present || (base && baselineText(base));
    const target = g.shortTerm?.trim() || g.outcome;
    const review = [];
    if (!base) review.push("current-year baseline");
    if (!g.review) review.push("review date");
    if (!strength?.trim()) review.push("area strengths");
    if (!present) review.push("present level");
    if (!g.longTerm?.trim()) review.push("long-term goal");
    if (!target) review.push("short-term goal");
    if (name === "Literacy") review.push("choose a specific literacy section");
    section.strengths.push(prefix(strength));
    const baselineValue = base && scoreText(base);
    const baselineLabel = base && "Baseline " + fmt(base.date);
    section.present.push(
      prefix(
        join(
          present,
          baselineValue && !present?.includes(baselineValue)
            ? mark(baselineLabel, baselineValue)
            : baselineLabel,
        ),
      ),
    );
    section.long.push(prefix(g.longTerm));
    const attached = linked.get(g.uid) || [];
    const sessions = attached.filter(
      (s) =>
        s.kind === "Session" &&
        s.attendance === "Present" &&
        s.date <= generated,
    );
    const supports = attached.filter(
      (e) =>
        e.kind === "Accommodation" &&
        e.status === "In use" &&
        e.date <= generated,
    );
    const methods = [g.evaluationMethod, base?.evaluationMethod];
    const findings = [g.findings];
    const same = base ? bySkill.get(skillKey(base)) || [] : [];
    const unambiguous = same.filter((a) => a.stage === "Baseline").length === 1;
    if (!unambiguous && same.some((a) => a.stage !== "Baseline" && !a.baseline))
      review.push("ambiguous follow-up omitted");
    if (
      base &&
      byBaseline.get(base.uid)?.some((a) => skillKey(a) !== skillKey(base))
    )
      review.push("different measurement excluded from comparison");
    const comparisons = base
      ? same.filter(
          (a) =>
            a.date >= base.date &&
            a.date <= generated &&
            (a.baseline === base.uid || (!a.baseline && unambiguous)),
        )
      : [];
    for (const stage of ["Midline", "Endline"]) {
      const assessment = last(comparisons.filter((a) => a.stage === stage));
      const note = stage === "Midline" ? g.midline : g.endline;
      if (note) findings.push(mark(stage, note));
      if (assessment) {
        let value = scoreText(assessment);
        if (
          assessment.measure === "Percentage accuracy" &&
          base.score !== undefined
        ) {
          const delta = Number(
            (Number(assessment.score) - Number(base.score)).toFixed(2),
          );
          value +=
            " (" +
            (delta > 0 ? "+" : "") +
            delta +
            " percentage points from baseline)";
        }
        findings.push(
          mark(
            stage + " " + fmt(assessment.date),
            join(
              value,
              assessment.support,
              assessment.observations,
              stage === "Midline"
                ? mark("Skills acquired", assessment.acquired)
                : mark("Achieved", assessment.achieved),
              stage === "Midline"
                ? mark("Emerging", assessment.emerging)
                : mark("Partially achieved", assessment.partial),
              stage === "Midline"
                ? mark("Support needed", assessment.needs)
                : mark("Remaining", assessment.remaining),
            ),
          ),
        );
        methods.push(assessment.evaluationMethod);
      }
    }
    for (const setting of new Set(
      sessions.map((s) => s.setting || "Session"),
    )) {
      const s = last(
        sessions.filter(
          (e) =>
            (e.setting || "Session") === setting && (e.performance || e.score),
        ),
      );
      if (!s) continue;
      findings.push(
        mark(
          setting + " " + fmt(s.date),
          join(s.performance, mark("Score", s.score), s.support),
        ),
      );
      methods.push(s.evaluationMethod);
    }
    const types = unique(methods);
    if (!types.length) review.push("evaluation method");
    if (!unique(findings).length) review.push("evaluation findings");
    findings.push(
      mark("Goal status", g.progress),
      g.progress === "Discontinued" ? g.justification : "",
    );
    if (
      !unique([g.strategy, g.resources, ...sessions.map((s) => s.strategy)])
        .length
    )
      review.push("strategies or materials");
    if (!unique([g.accommodations, ...supports.map((s) => s.strategy)]).length)
      review.push("accommodations or explicit none");
    if (review.length) issues.push(g.skill + " — " + review.join(", ") + ".");
    const goalText = [
      prefix(target),
      g.outcome !== target ? mark("Outcome", g.outcome) : "",
      mark("Criteria", join(g.criterion, g.mastery)),
      mark("Conditions", join(g.conditions, g.support)),
      mark("Review", fmt(g.review)),
      mode === "working" ? mark("Version", g.status) : "",
    ];
    section.targets.push({
      goal: g,
      values: [
        unique(goalText).join("\n"),
        unique(findings).join("\n"),
        types.join("\n"),
      ],
    });
    section.strategies.push(
      g.strategy,
      g.resources,
      ...sessions.map((s) => s.strategy),
    );
    section.supports.push(g.accommodations, ...supports.map((s) => s.strategy));
    section.methods.push(...types);
  }
  const areas = [...groups.values()].filter(
    (s) => includeEmpty || s.targets.length,
  );
  for (const a of areas)
    for (const k of [
      "strengths",
      "present",
      "long",
      "strategies",
      "supports",
      "methods",
    ])
      a[k] = unique(a[k]);
  const status =
    mode === "approved"
      ? "Approved goals only"
      : "Working copy · latest goal versions";
  const notice = issues.length
    ? "Incomplete · review required"
    : mode === "working" || pending.length
      ? "For review · unapproved changes"
      : "For team review and signatures";
  const subtitle = join(code(child.id), status, notice);
  const signLabel = join(child.name, code(child.id), yearLabel(y), status);
  return {
    header,
    periods,
    team,
    goals,
    pending,
    areas,
    issues,
    status,
    subtitle,
    plan,
    ageDate,
    generated,
    signLabel,
  };
}
export const goalHead = [
  "Short Term Goals",
  "Evaluation findings",
  "Type of Evaluation",
];
export const signHead = ["Team Members", "Signature", "Date"];
export const before = [
  ["Areas of Strength", "strengths"],
  ["Present Level", "present"],
  ["Long Term Goals", "long"],
];
export const after = [
  ["Strategies and Materials Used", "strategies"],
  ["Accommodations Given", "supports"],
  ["Type of Evaluation", "methods"],
];
export const reportTitle = "Individualized Education Program";
export function lines(area, key) {
  return area[key].length ? area[key] : ["Not recorded"];
}
export const signRows = (model) =>
  model.team.map(([role, name]) => [role + (name ? "\n" + name : ""), "", ""]);
