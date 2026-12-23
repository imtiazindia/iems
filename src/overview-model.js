import { today } from "../shared.js";
import { scoreText } from "./iep-model.js";

export function chronological(a, b) {
  return a.date.localeCompare(b.date) || a.seq - b.seq;
}
export const last = (rows) => rows.toSorted(chronological).at(-1);
export const join = (...values) =>
  [...new Set(values.filter(Boolean))].join(" · ");
export function goalEvidence(goal, rows, asOf = today()) {
  const sessions = rows
    .filter(
      (r) =>
        r.kind === "Session" &&
        r.goal === goal.uid &&
        r.attendance === "Present" &&
        r.date <= asOf,
    )
    .sort(chronological);
  const base = rows.find(
    (r) =>
      r.kind === "Assessment" &&
      r.uid === goal.baseline &&
      r.stage === "Baseline" &&
      r.date <= asOf,
  );
  const same = base
    ? rows.filter(
        (r) =>
          r.kind === "Assessment" &&
          r.domain === base.domain &&
          r.skill.trim().toLowerCase() === base.skill.trim().toLowerCase() &&
          r.measure === base.measure &&
          (r.unit || "") === (base.unit || ""),
      )
    : [];
  const unique = same.filter((r) => r.stage === "Baseline").length === 1;
  const assessments = base
    ? same
        .filter(
          (a) =>
            a.date >= base.date &&
            a.date <= asOf &&
            (a === base ||
              (a.stage !== "Baseline" &&
                (a.baseline === base.uid || (!a.baseline && unique)))),
        )
        .sort(chronological)
    : [];
  const numeric = !!goal.attempts;
  const percent = !numeric && base?.measure === "Percentage accuracy";
  const scale = numeric ? Number(goal.attempts) : percent ? 100 : null;
  const scores = numeric
    ? sessions
        .filter(
          (s) => s.attempts === goal.attempts && s.successes !== undefined,
        )
        .map((s) => ({ value: Number(s.successes), date: s.date }))
    : percent
      ? assessments.map((a) => ({ value: Number(a.score), date: a.date }))
      : [];
  const points = scores.filter(
    (p) => Number.isFinite(p.value) && p.value >= 0 && p.value <= scale,
  );
  const target = numeric ? +goal.targetCount : null;
  let streak = 0;
  if (target)
    for (const p of points) streak = p.value >= target ? streak + 1 : 0;
  const result = points.length
    ? points.at(-1).value + (numeric ? "/" + scale : "%")
    : "";
  const summary =
    target && points.length
      ? streak
        ? streak +
          " consecutive " +
          (streak === 1 ? "check" : "checks") +
          " at target"
        : "Below target"
      : goal.progress || goal.status;
  return {
    sessions,
    assessments,
    scale,
    points,
    target,
    streak,
    result,
    summary,
    latest: sessions.at(-1),
    baseline: base && scoreText(base),
  };
}
export function overviewFor(c, entries, asOf = today()) {
  const rows = entries.filter((r) => r.student === c.id && r.year === c.year);
  const goals = rows.filter(
    (r) =>
      r.kind === "IEP" &&
      r.status === "Approved" &&
      r.progress !== "Discontinued",
  );
  const plan = rows.find((r) => r.kind === "IEPPeriod");
  const meeting = rows
    .filter(
      (r) =>
        r.kind === "Meeting" &&
        r.date >= asOf &&
        (r.type === "IEP review" || /iep|team review/i.test(r.purpose || "")),
    )
    .sort(chronological)[0];
  const reviews = goals
    .filter((g) => g.progress !== "Achieved" && g.review)
    .map((g) => g.review)
    .sort();
  const sessions = rows.filter(
    (e) => e.kind === "Session" && e.attendance === "Present" && e.date <= asOf,
  );
  const note = last(
    [
      ...sessions,
      ...rows.filter(
        (e) =>
          e.kind === "Feedback" && e.date <= asOf && e.fromFamily === false,
      ),
    ].filter((e) => e.observations || e.performance),
  );
  const family = last(
    rows.filter(
      (e) => e.kind === "Feedback" && e.fromFamily === true && e.date <= asOf,
    ),
  );
  const next = last(sessions.filter((e) => e.next));
  return {
    goals: goals.map((g) => ({ ...g, evidence: goalEvidence(g, rows, asOf) })),
    plan,
    meeting,
    review: reviews[0],
    note,
    family,
    focus: next?.next || c.focusNext || goals.find((g) => g.strategy)?.strategy,
    plans: rows.filter((e) => e.kind === "Plan"),
  };
}
