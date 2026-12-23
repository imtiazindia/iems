import { randomUUID } from "node:crypto";
import {
  year,
  today,
  validDay,
  latest,
  pick,
  assessmentDocuments,
} from "../shared.js";
import { baselineText } from "../src/iep-model.js";

const open = (plan) => ["Draft", "In review"].includes(plan?.status);
const proposalFields =
  "longTerm shortTerm strategy present criterion accommodations review strengths evaluationMethod owner programme resources attempts targetCount targetChecks familySummary";
const fields = proposalFields.split(" ");
const text = (value, limit = 6000) =>
  typeof value === "string" && value.length <= limit && value.trim();

export function validateCounts(d, check) {
  if (d.attempts || d.targetCount || d.targetChecks) {
    const positive = (n) =>
      typeof n === "string" && /^[1-9][0-9]{0,2}$/.test(n);
    check(
      positive(d.attempts) &&
        positive(d.targetCount) &&
        +d.targetCount <= +d.attempts &&
        (!d.targetChecks || positive(d.targetChecks)),
      "Enter whole numbers from 1 to 999. The target must fit the number of opportunities.",
    );
  }
}

// A follow-up without a link is safe to match only if the baseline is unique.
function evidenceFor(base, assessments) {
  const compatible = (a) =>
    a.domain === base.domain &&
    a.skill === base.skill &&
    a.measure === base.measure &&
    (a.unit || "") === (base.unit || "");
  const unique =
    assessments.filter((a) => a.stage === "Baseline" && compatible(a))
      .length === 1;
  const follow = assessments
    .filter(
      (a) =>
        a.stage !== "Baseline" &&
        compatible(a) &&
        (a.baseline ? a.baseline === base.uid : unique) &&
        a.date >= base.date,
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq)
    .at(-1);
  return follow || base;
}

function draftGoal(base, current, old, sources, child, owner, period) {
  const previous = old?.data || {};
  const skill = (previous.skill || base.skill).trim();
  const support = current.support || base.support;
  const target =
    current.measure === "Percentage accuracy"
      ? "Reach " +
        Math.min(100, Number(current.score) + 10) +
        "% accuracy across three weekly checks."
      : "Demonstrate the skill in a familiar activity across three weekly checks.";
  const strategies = sources.map((s) => s.findings);
  const next = current.next || current.changes || current.recommendations;
  const shortTerm =
    current.next ||
    previous.shortTerm ||
    previous.outcome ||
    skill + " — " + target;
  const suggested = [
    previous.strategy ||
      next ||
      "Model the skill, offer guided practice and record the support used.",
    ...strategies,
  ];
  return {
    ...pick(base, "domain area customArea subarea"),
    ...pick(previous, "domain area customArea subarea familySummary"),
    skill,
    baseline: base.uid,
    ...pick(previous, "attempts targetCount targetChecks"),
    present: baselineText(current),
    strengths:
      current.strengths ||
      base.strengths ||
      previous.strengths ||
      child.strengths ||
      "",
    longTerm:
      previous.longTerm ||
      skill +
        " — use this skill across everyday settings with appropriate supports.",
    shortTerm,
    strategy: [...new Set(suggested.flatMap((line) => line.split("\n")))].join(
      "\n",
    ),
    criterion:
      previous.criterion ||
      (current.measure === "Percentage accuracy" && !current.next
        ? target
        : "Record " +
          (current.measure === "Qualitative"
            ? "observed performance"
            : current.measure.toLowerCase()) +
          " and support used in three consecutive weekly checks."),
    accommodations:
      previous.accommodations ||
      current.needs ||
      base.needs ||
      (support && support !== "Independent" ? support : ""),
    review: period?.shortEnd >= today() ? period.shortEnd : today(90),
    evaluationMethod:
      current.evaluationMethod ||
      base.evaluationMethod ||
      previous.evaluationMethod ||
      "Weekly observation",
    programme: previous.programme || child.programmes?.[0] || "",
    owner: owner || previous.owner || "",
    resources: previous.resources || "",
  };
}

function checkGoal(goal, check) {
  for (const key of [
    "longTerm",
    "shortTerm",
    "strategy",
    "present",
    "criterion",
  ])
    check(
      text(goal[key]),
      "Complete the goals, present level, strategy and criteria for " +
        goal.skill +
        ".",
    );
  check(
    validDay(goal.review) && goal.review >= today(),
    "Choose a current or future review date for " + goal.skill + ".",
  );
  validateCounts(goal, check);
}

export async function proposalAction({ q, check, audit, p, c, b, admin }) {
  const { operation } = b;
  const scope = [c.id, c.year];
  const [last] = await q(
    "select uid,seq,data from entries where student=$1 and year=$2 and kind='IEPProposal' order by seq desc limit 1",
    scope,
  );
  const previous = last?.data;
  const result = (seq, plan) => ({ seq: seq || 0, plan: plan || null });
  if (operation === "read") {
    await audit("Viewed IEP proposal", scope.join(" / "));
    const decisions = await q(
      `select at,author,data->>'status' as status,data->>'reason' as reason
      from entries where student=$1 and year=$2 and kind='IEPProposal' and data->>'status' in ('Approved','Denied')
      order by seq desc`,
      scope,
    );
    return { ...result(last?.seq, previous), decisions };
  }
  check(c.year >= year, "Historical records are read-only.");
  check(
    b.seq === (last?.seq || 0),
    "The proposal changed. Reopen it before continuing.",
  );
  const starting = operation === "generate";
  if (starting) check(!open(previous), "A proposal is already open.");
  else {
    check(open(previous), "No proposal is open.");
    if (previous.status === "In review") check(admin);
  }
  const uid = starting ? randomUUID() : last.uid;
  const goals = latest(
    await q(
      "select uid,seq,data from entries where student=$1 and year=$2 and kind='IEP' order by seq",
      scope,
    ),
  );
  const forBase = (id) => goals.filter((g) => g.data.baseline === id);
  let plan;
  if (starting || operation === "regenerate") {
    if (!starting) check(previous.status === "Draft");
    const { baselines, sources = [] } = b;
    check(
      Array.isArray(baselines) &&
        baselines.length &&
        baselines.length <= 50 &&
        new Set(baselines).size === baselines.length,
      "Select between 1 and 50 distinct baselines.",
    );
    check(
      Array.isArray(sources) && sources.length <= 50,
      "Check the selected reports.",
    );
    const assessments = (
      await q(
        `select e.uid,e.data,e.seq from entries e join people p on p.id=e.author
      where e.student=$1 and e.year=$2 and e.kind='Assessment' and p.role in ('Administrator','Special Educator')`,
        scope,
      )
    )
      .map((a) => ({ ...a.data, uid: a.uid, seq: a.seq }))
      .filter((a) => a.date <= today());
    const files = await q(
      "select id,filename,category from files where student=$1 and year=$2",
      scope,
    );
    const links = sources.map((s) => {
      const file = files.find(
        (f) => f.id === s?.file && assessmentDocuments.includes(f.category),
      );
      check(
        file && baselines.includes(s.baseline),
        "Link each report to a selected assessment for this child.",
      );
      check(
        text(s.findings, 2000),
        "Enter teaching findings for every selected report.",
      );
      return {
        file: file.id,
        filename: file.filename,
        baseline: s.baseline,
        findings: s.findings.trim(),
      };
    });
    check(
      new Set(links.map((s) => s.file + ":" + s.baseline)).size ===
        links.length,
      "Remove the duplicate report link.",
    );
    const [person] = await q(
      "select name from people where id=$1 and active and role='Special Educator'",
      [Number(c.educator) || null],
    );
    const [period] = await q(
      "select data from entries where student=$1 and year=$2 and kind='IEPPeriod' order by seq desc limit 1",
      scope,
    );
    const items = baselines.map((id) => {
      const base = assessments.find(
        (a) => a.uid === id && a.stage === "Baseline",
      );
      check(
        base,
        "Choose a baseline filed by an administrator or special educator for this child and year.",
      );
      const matches = forBase(id);
      const old = matches[0];
      check(
        !old || (matches.length === 1 && old.data.status === "Approved"),
        "Resolve outstanding or multiple goals for " +
          base.skill +
          " before drafting.",
      );
      const current = evidenceFor(base, assessments);
      const reports = links.filter((s) => s.baseline === id);
      const goal = draftGoal(
        base,
        current,
        old,
        reports,
        c,
        person?.name,
        period?.data,
      );
      check(
        fields.every((k) => (goal[k] || "").length <= 6000),
        "Shorten the combined findings for " + base.skill + ".",
      );
      return {
        uid: old?.uid || randomUUID(),
        prior: old?.seq || 0,
        evidence: current.uid,
        reports,
        goal,
      };
    });
    plan = { status: "Draft", items };
  } else if (operation === "save" || operation === "submit") {
    check(operation !== "submit" || previous.status === "Draft");
    check(
      Array.isArray(b.goals) && b.goals.length === previous.items.length,
      "Check all proposed goals.",
    );
    const items = previous.items.map((item, index) => {
      const edits = b.goals[index];
      check(
        edits?.baseline === item.goal.baseline,
        "Check the assessment links.",
      );
      const goal = { ...item.goal, ...pick(edits, proposalFields) };
      check(
        fields.every(
          (k) =>
            goal[k] === undefined ||
            (typeof goal[k] === "string" && goal[k].length <= 6000),
        ),
        "Invalid goal field.",
      );
      if (operation === "submit" || previous.status === "In review")
        checkGoal(goal, check);
      return { ...item, goal };
    });
    plan = {
      items,
      status: operation === "submit" ? "In review" : previous.status,
    };
  } else {
    check(
      admin &&
        previous.status === "In review" &&
        ["approve", "deny"].includes(operation),
    );
    if (operation === "deny") {
      check(text(b.reason, 2000), "Enter a reason for denial.");
      plan = { ...previous, status: "Denied", reason: b.reason.trim() };
    } else {
      // Publish only the version the HoD reviewed. One transaction covers every goal and the decision.
      for (const { uid: goalId, prior, goal } of previous.items) {
        checkGoal(goal, check);
        const matches = forBase(goal.baseline);
        const old = matches[0];
        check(
          prior ? matches.length === 1 && old.seq === prior : !old,
          "An active goal changed. Deny this proposal and generate a fresh draft.",
        );
        const data = {
          ...old?.data,
          ...goal,
          outcome: goal.shortTerm,
          date: today(),
          progress: old?.data.progress || "Not started",
          status: "Approved",
          shared: old?.data.shared || "No",
        };
        delete data.decision;
        await q(
          "insert into entries(uid,student,year,kind,data,author) values($1,$2,$3,'IEP',$4,$5)",
          [goalId, ...scope, data, p.id],
        );
      }
      plan = { ...previous, status: "Approved" };
    }
  }
  plan.version = starting ? 1 : previous.version + 1;
  const [{ seq }] = await q(
    "insert into entries(uid,student,year,kind,data,author) values($1,$2,$3,'IEPProposal',$4,$5) returning seq",
    [uid, ...scope, plan, p.id],
  );
  await audit(
    "IEP proposal · " + operation + " · v" + plan.version,
    c.id + " / " + uid,
  );
  return result(seq, plan);
}
