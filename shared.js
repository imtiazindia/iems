export const today = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export const year =
  Number(today().slice(0, 4)) - (Number(today().slice(5, 7)) < 4 ? 1 : 0);
export const school = "Maple Grove School";
export const grades = [
  "Nursery",
  "LKG",
  "UKG",
  ...Array.from({ length: 12 }, (_, i) => "Grade " + (i + 1)),
];
export const roles = [
  "Administrator",
  "Department Head",
  "Coordinator",
  "Special Educator",
  "Resource Teacher",
  "Counsellor",
  "Class Teacher",
  "School Head",
  "Family",
];
export const full = (p) =>
  ["Administrator", "Department Head", "School Head"].includes(p.role);
export const lead = (p) =>
  ["Administrator", "Department Head"].includes(p.role);
export const clinician = (p) => p.role === "Counsellor";
export const specialist = (p) =>
  lead(p) || ["Special Educator", "Resource Teacher"].includes(p.role);
// Clinical permission never extends the annual caseload.
export const clinicalFields =
  "diagnosis disabilityClassification severity severityScope associatedDifficulties assessmentDate medical previous therapy milestones";
export const restrictedDocuments = [
  "External assessment",
  "Medical",
  "Psychological",
  "Speech and language",
  "Occupational therapy",
];
export const assessmentDocuments = [
  ...restrictedDocuments,
  "Academic",
  "Previous IEP",
  "Evidence",
  "Other",
];
export const clinicalRoles = ["Special Educator"];
export function clinicalAccess(person, child) {
  return (
    person.role === "Administrator" ||
    (clinicalRoles.includes(person.role) &&
      person.details?.clinicalAccess !== "No" &&
      Number(child?.educator) === person.id)
  );
}
export const classroom = (p) => p.role === "Class Teacher";
export const domains = [
  "Cognitive development",
  "Receptive language",
  "Expressive language",
  "Functional communication",
  "Literacy",
  "Numeracy",
  "Fine motor skills",
  "Gross motor skills",
  "Social interaction",
  "Emotional regulation",
  "Behaviour and task engagement",
  "Adaptive and daily living skills",
  "Sensory processing and preferences",
  "Attention and executive functioning",
  "Classroom readiness",
  "Independence and participation",
];
export const programmes = [
  "Early Intervention",
  "Academic Support Classes",
  "Enrichment Skills",
  "Small Group Interventions",
  "Classroom Accommodations",
  "In Class Support",
  "Individual Special Education",
  "Group Intervention",
  "Counselling Support",
  "Behaviour / Emotional Support",
];
export const ratings = [
  "0 – Not yet demonstrated",
  "1 – Full support",
  "2 – Considerable support",
  "3 – Minimal support",
  "4 – Independent",
  "NA – Not assessed",
];
export const stages = ["Baseline", "Midline", "Endline"];
export const measures = [
  "Percentage accuracy",
  "Correct responses",
  "Rating",
  "Frequency",
  "Duration (minutes)",
  "Task completion",
  "Prompting level",
  "Rubric",
  "Qualitative",
];
export const goalStates = [
  "Not started",
  "In progress",
  "Emerging",
  "Achieved",
  "Partially achieved",
  "Requires modification",
  "Discontinued",
];
export const referrals = [
  "New",
  "Under review",
  "Screening pending",
  "Assessment in progress",
  "Support recommended",
  "Referred for external evaluation",
  "Under monitoring",
  "Closed",
];
export const kinds = [
  "Referral",
  "Template",
  "Screening",
  "Assessment",
  "IEP",
  "IEPPeriod",
  "Plan",
  "Session",
  "Accommodation",
  "Meeting",
  "Feedback",
  "Counselling",
  "Programmes",
];
export const iepAreas = [
  "Oral language",
  "Reading and comprehension",
  "Spelling",
  "Written expression",
  "Mathematics",
  "Behaviour",
];
export function reportArea(domain) {
  if (["Receptive language", "Expressive language"].includes(domain))
    return iepAreas[0];
  if (domain === "Numeracy") return iepAreas[4];
  if (domain === "Behaviour and task engagement") return iepAreas[5];
  return domain;
}
export function validDay(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function periodError(d) {
  for (const [start, end, label] of [
    ["longStart", "longEnd", "Long-term"],
    ["shortStart", "shortEnd", "Short-term"],
  ]) {
    if (!validDay(d[start]) || !validDay(d[end]))
      return label + " dates are required.";
    if (d[end] < d[start]) return label + " end date must follow the start.";
  }
  if (d.shortStart < d.longStart || d.shortEnd > d.longEnd)
    return "Keep the short-term period within the long-term period.";
}
export function allowed(p, kind) {
  if (p.role === "School Head") return false;
  if (kind === "Counselling") return clinician(p);
  if (["Template", "Programmes"].includes(kind)) return lead(p);
  if (["Referral", "Feedback"].includes(kind)) return true;
  if (kind === "Meeting")
    return specialist(p) || clinician(p) || p.role === "Coordinator";
  if (kind === "Accommodation") return specialist(p) || classroom(p);
  if (kind === "Session") return specialist(p) || clinician(p);
  return specialist(p);
}
export function latest(entries) {
  return [...new Map(entries.map((e) => [e.uid, e])).values()];
}
export const code = (id) => "IEMS-" + String(id).padStart(4, "0");
export const yearLabel = (y) => y + "–" + String(Number(y) + 1).slice(-2);
export const title = (e) =>
  e.name ||
  e.skill ||
  e.purpose ||
  e.reason ||
  e.activity ||
  e.strategy ||
  e.topic ||
  e.domain ||
  e.kind;
export const list = (s) =>
  (s || "")
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);
export const pick = (o, keys) =>
  Object.fromEntries(
    keys
      .split(" ")
      .filter((k) => Object.hasOwn(o, k))
      .map((k) => [k, o[k]]),
  );
export const team = [
  "teacher",
  "educator",
  "counsellor",
  "coordinator",
  "resource",
];
export function assigned(p, c) {
  return (
    full(p) ||
    (p.role === "Family"
      ? p.student === c.id
      : team.some((k) => Number(c[k]) === p.id) ||
        (p.role === "Coordinator" &&
          ((p.details.grades || []).includes(c.grade) ||
            (p.details.programmes || []).some((x) =>
              c.programmes.includes(x),
            ))))
  );
}
