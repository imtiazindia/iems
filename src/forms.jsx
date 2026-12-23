import React, { useState } from "react";
import { X } from "lucide-react";
import {
  team,
  yearLabel,
  grades,
  roles,
  today,
  ratings,
  domains,
  stages,
  measures,
  goalStates,
  referrals,
  list,
  lead,
  pick,
  classroom,
  title,
  iepAreas,
  clinicalAccess,
  clinicalRoles,
  restrictedDocuments,
  reportArea,
} from "../shared";
import { useApp, pretty, staffName } from "./state";
import { baselineText } from "./iep-model";

const yes = ["No", "Yes"],
  date = "date*|Date|date",
  notes = "observations|Observations|area";
const select = (key, label, options, required = false) => [
  key + (required ? "*" : ""),
  label,
  options,
];
const domain = select("domain", "Domain", domains, true);
const consent = ["Pending", "Recorded", "Declined", "Withdrawn"];
const status = select("status", "Status", ["Active", "Inactive"]);
export const sections = {
  "Child details": [
    "name*|Full name",
    "admission*|Admission number",
    "dob*|Date of birth|date",
    "gender",
    "section",
    "admissionDate|Admission date|date",
    "enrolmentYear|Year of enrolment (if different or missing)|number",
  ],
  "Family and consent": [
    "guardian|Parent or guardian",
    "phone|Phone|tel",
    "email|Email|email",
    "language|Preferred language",
    "address",
    "emergency|Emergency contact",
    select("consent", "Guardian consent", consent),
    "consentDate|Consent date|date",
    "consentReference|Consent reference",
    select("photoConsent", "Photograph consent", yes),
  ],
  "Strengths and interests": [
    "strengths",
    "interests",
    "learning|Preferred learning methods",
    "childVoice|In the child’s own words|area",
    "learningNeeds|Learning needs and supports|area",
    "regulation|Participation and regulation|area",
    "focusNext|Focus for the next session|area",
    "familyPriority|Family priority|area",
    "reviewFocus|For the team review|area",
    "communication|Communication preferences",
    "motivators",
    "independence|Independent skills",
    "competence|Areas of competence",
  ],
  Background: [
    "reason|Referral reason",
    "concerns|Parent concerns",
    "teacherNotes|Teacher observations",
    "schoolHistory|School history",
  ],
  "Clinical profile · restricted": [
    "diagnosis|Documented diagnosis",
    "disabilityClassification|Disability classification",
    "severity|Documented severity",
    "severityScope|Area to which severity applies",
    "assessmentDate|Clinical assessment date|date",
    "associatedDifficulties|Associated difficulties|area",
    "milestones",
    "medical|Medical history",
    "previous|Previous assessments",
    "therapy|Previous interventions",
  ],
};
const stagesExtra = {
  Baseline: ["accuracy", "frequency", "strengths", "needs|Support needs"],
  Midline: [
    "acquired|Skills acquired",
    "emerging|Emerging skills",
    "needs|Continued support",
    "independence",
    "effectiveness",
    "changes|Modifications",
  ],
  Endline: [
    "achieved|Achieved goals",
    "partial|Partially achieved",
    "remaining|Unachieved goals",
    "generalisation",
    "independence",
    "recommendations",
    "next|Next steps",
  ],
};
function schema(kind, app, d, original, c) {
  const { people, programmes, current, me, children } = app;
  const options = people
    .filter((p) => p.active && p.role !== "Family")
    .map((p) => [String(p.id), p.name + " · " + p.role]);
  const links = current.filter((e) => e.student === c?.id);
  const goals = links.filter(
    (e) => e.kind === "IEP" && e.status === "Approved",
  );
  const bases = links.filter(
    (e) => e.stage === "Baseline" && e.kind === "Assessment",
  );
  const link = (key, label, items) =>
    select(
      key,
      label,
      items.map((e) => [e.uid, title(e) + " · " + e.date]),
      true,
    );
  const programme = select(
    "programme",
    "Programme",
    c?.programmes || programmes,
    true,
  );
  const support = "support|Level of support";
  const shared = select("shared", "Share with family", yes);
  const areaFields = [
    select("area", "IEP section", [
      ...iepAreas,
      "Use assessment domain",
      "Other area",
    ]),
    ...(d.area === "Other area" ? ["customArea*|Additional IEP section"] : []),
    "subarea|Subarea or communication mode",
  ];
  const evaluation = "evaluationMethod|Type of evaluation";
  if (kind === "Profile" || kind === "Promote")
    return Object.entries(sections)
      .filter(
        ([label]) =>
          !label.startsWith("Clinical") ||
          (clinicalAccess(me, original || d) &&
            kind === "Profile" &&
            (!original || app.clinicalLoaded)),
      )
      .flatMap(([k, v], i) => [
        "#" + k,
        ...v,
        ...(i
          ? []
          : [
              select("grade", "Grade", grades, true),
              ["programmes", "Programmes *", programmes, "multi"],
              ...team
                .filter(
                  (key) =>
                    key !== "educator" ||
                    !original ||
                    me.role === "Administrator",
                )
                .map((key) =>
                  select(
                    key,
                    key === "teacher" ? "Class teacher" : pretty(key),
                    options,
                  ),
                ),
              ...(!original ? ["pin*|Parent PIN (1000–5000)|pin"] : []),
              ...(kind === "Promote"
                ? [
                    select(
                      "carry",
                      "Carry forward unfinished approved goals as drafts",
                      yes,
                    ),
                  ]
                : []),
            ]),
      ]);
  return {
    Account: [
      "name*|Display name",
      ...(!original
        ? [
            select(
              "role",
              "Role",
              roles.filter((r) => r !== "Family"),
              true,
            ),
          ]
        : []),
      status,
      (original ? "pin|New PIN (blank keeps current)" : "pin*|Staff PIN") +
        "|pin",
      ...(clinicalRoles.includes(d.role)
        ? [
            select(
              "clinicalAccess",
              "Clinical profile access within assigned caseload",
              yes,
            ),
          ]
        : []),
      "designation",
      "department",
      ...(d.role === "Coordinator"
        ? [
            ["grades", "Assigned grades", grades, "multi"],
            ["programmes", "Assigned programmes", programmes, "multi"],
          ]
        : []),
    ],
    Programmes: ["items*|Programmes, one per line|area"],
    Template: [
      "name*|Checklist name",
      domain,
      "subdomain",
      "grade|Grades",
      "age|Age range",
      "description|Expected performance|area",
      "items*|Skill indicators, one per line|area",
      "scale*|Rating scale, one option per line|area",
    ],
    Referral: [
      date,
      "reason*|Reason for referral|area",
      "area|Area of concern",
      notes,
      "previous|Previous support",
      select("priority", "Priority", ["Routine", "High", "Urgent"]),
      ...(!(classroom(me) || me.role === "Family")
        ? [
            select("status", "Status", referrals),
            "action|Action taken",
            "owner|Assigned professional",
            "due|Review by|date",
          ]
        : []),
    ],
    Screening: [
      date,
      ...(!original
        ? [
            select(
              "template",
              "Checklist",
              current
                .filter((e) => e.kind === "Template")
                .map((e) => [e.uid, e.name]),
              true,
            ),
          ]
        : []),
      "$checklist",
      notes,
      "priority|Areas for further assessment",
      "evidence|Evidence reference",
    ],
    IEPPeriod: [
      "cadence*|Review or meeting frequency",
      "#Long-term goals",
      "longStart*|Start date|date",
      "longEnd*|End date|date",
      "#Short-term goals",
      "shortStart*|Start date|date",
      "shortEnd*|End date|date",
    ],
    Assessment: [
      date,
      select("stage", "Assessment stage", stages, true),
      ...(d.stage !== "Baseline"
        ? [
            select(
              "baseline",
              "Linked baseline",
              bases.map((e) => [
                e.uid,
                e.skill + " · " + e.domain + " · " + e.date,
              ]),
            ),
          ]
        : []),
      domain,
      ...(d.stage === "Baseline" ? areaFields : []),
      "skill*|Skill indicator",
      evaluation,
      select("measure", "Measurement", measures, true),
      ...(d.measure === "Qualitative" ? [] : ["score*|Score|number"]),
      "unit|Scale or maximum",
      support,
      "level|Current performance",
      ...stagesExtra[d.stage || "Baseline"],
      notes,
      "evidence|Evidence reference",
      "due|Next assessment|date",
    ],
    IEP: [
      ...(!original || (original.previous && !original.baseline)
        ? [link("baseline", "Generate from baseline", bases)]
        : []),
      date,
      domain,
      ...areaFields,
      "skill*|Target skill",
      "present*|Present level|area",
      "outcome*|Expected outcome|area",
      "criterion*|Measurement criteria",
      "mastery|Mastery criterion",
      "attempts|Opportunities per check (optional)|number",
      "targetCount|Successful attempts required|number",
      "targetChecks|Consecutive checks required|number",
      "conditions",
      support,
      "review*|Review date|date",
      select("progress", "Goal status", goalStates, true),
      ...(d.progress === "Discontinued"
        ? ["justification*|Reason for discontinuing"]
        : []),
      "#Individualised education plan",
      "background",
      "strengths|Areas of strength for this section|area",
      "longTerm|Long-term goal|area",
      "shortTerm|Short-term goal (defaults to expected outcome)|area",
      "findings|Educator’s evaluation findings|area",
      evaluation,
      "strategy|Teaching strategies",
      "accommodations",
      "resources",
      programme,
      "frequency",
      "duration|Minutes per session|number",
      "owner|Responsible professional",
      "input|Parent and teacher input",
      "midline|Midline review",
      "endline|Endline outcomes",
      "recommendations",
      shared,
      "familySummary|Parent-friendly summary|area",
    ],
    Plan: [
      date,
      programme,
      link("goal", "Approved goal", goals),
      domain,
      "owner|Assigned professional",
      "frequency*|Frequency",
      "duration*|Duration in minutes|number",
      "start|Start date|date",
      "end|End date|date",
      "schedule|Session schedule",
      "due|Next session|date",
    ],
    Session: [
      date,
      programme,
      link("goal", "Approved goal", goals),
      select("mode", "Session type", ["Individual", "Group"]),
      ...(d.mode === "Group"
        ? ["group*|Group reference (reuse across participants)"]
        : []),
      select(
        "attendance",
        "Attendance",
        ["Present", "Absent", "Cancelled"],
        true,
      ),
      select("setting", "Setting", [
        "Structured session",
        "Classroom",
        "Natural environment",
      ]),
      "duration|Minutes|number",
      "activity*|Activity",
      "strategy",
      "performance",
      "score|Accuracy or score",
      evaluation,
      support,
      "participation",
      notes,
      "next|Next steps",
    ],
    Accommodation: [
      date,
      select(
        "goal",
        "Related IEP goal",
        goals.map((e) => [e.uid, e.skill + " · " + e.date]),
      ),
      select("category", "Category", [
        "Instructional",
        "Assessment",
        "Environmental",
        "Communication",
        "Visual",
        "Assistive devices",
        "Sensory",
        "Behavioural",
        "Transition",
        "Additional time",
      ]),
      "strategy*|Recommended strategy",
      "owner|Responsible teacher",
      select("status", "Implementation", ["Recommended", "In use", "Reviewed"]),
      notes,
      "effectiveness",
      "review|Review date|date",
    ],
    Feedback: [
      date,
      "observations*|Observations|area",
      "changes|Changes noticed",
      "independence",
      "concerns",
      "effectiveness",
      ...(me.role !== "Family"
        ? [
            "participation",
            "academic",
            "social",
            "communication",
            "behaviour",
            "accommodations",
          ]
        : []),
    ],
    Meeting: [
      date,
      "time|Time|time",
      select("type", "Meeting type", [
        "Parent meeting",
        "Teacher consultation",
        "Multidisciplinary",
        "IEP review",
        "Department review",
      ]),
      "purpose*|Purpose",
      "location",
      "participants",
      "summary|Discussion summary|area",
      "decisions",
      "actions|Action points",
      "owner|Responsible person",
      "due|Follow-up date|date",
      ["shared", "Share date, time, location and purpose with family", yes],
    ],
    Counselling: [
      date,
      "observations*|Restricted notes|area",
      "recommendations|Recommendations|area",
    ],
    Document: [
      select(
        "category",
        "Category",
        me.role === "Counsellor"
          ? ["Counselling"]
          : [
              "Academic",
              ...(clinicalAccess(me, c) ? restrictedDocuments : []),
              "Previous IEP",
              "Signed IEP",
              "Evidence",
              "Photograph",
              "Consent",
              "Other",
            ],
        true,
      ),
      "file*|PDF, PNG or JPEG up to 2 MB|file",
    ],
  }[kind];
}
export function strip(e) {
  const { id, revision, seq, uid, student, year, kind, author, at, ...data } =
    e || {};
  return data;
}
function defaults(kind, app, child, source) {
  if (kind === "Account")
    return source
      ? {
          name: source.name,
          role: source.role,
          status: source.active ? "Active" : "Inactive",
          clinicalAccess: source.role === "Special Educator" ? "Yes" : "No",
          ...source.details,
        }
      : { role: "Special Educator", status: "Active", clinicalAccess: "Yes" };
  if (kind === "Promote")
    return {
      ...strip(source),
      grade: grades[grades.indexOf(source.grade) + 1] || source.grade,
      carry: "Yes",
    };
  if (source) return strip(source);
  const common = { date: today() },
    programme = child?.programmes?.[0] || "";
  return (
    {
      Profile: {
        programmes: [],
        photoConsent: "No",
        consent: "Pending",
        ...(!lead(app.me) ? { educator: String(app.me.id) } : {}),
      },
      Template: { scale: ratings.join("\n") },
      Programmes: { items: app.programmes.join("\n") },
      Document: {},
      Assessment: { ...common, stage: "Baseline", measure: measures[0] },
      IEPPeriod: { ...common, cadence: "Quarterly" },
      Referral: { ...common, status: "New", priority: "Routine" },
      Session: {
        ...common,
        mode: "Individual",
        setting: "Structured session",
        attendance: "Present",
        programme,
      },
      Plan: { ...common, programme },
      IEP: {
        ...common,
        progress: "Not started",
        shared: "No",
        programme,
        owner: app.me.name,
      },
      Meeting: { ...common, shared: "No", type: "Parent meeting" },
    }[kind] || common
  );
}
export function Dialog({ heading, children, close }) {
  const ref = React.useRef();
  React.useEffect(() => {
    const el = ref.current;
    el.showModal();
    // A phone keyboard can shrink the visual viewport without resizing the page.
    const viewport = window.visualViewport;
    const fit = () => {
      if (!viewport || viewport.scale !== 1) return;
      const keyboard = window.innerHeight - viewport.height > 90;
      el.classList.toggle("keyboard", keyboard);
      el.style.setProperty("--visible-height", viewport.height + "px");
      el.style.setProperty("--visible-top", viewport.offsetTop + "px");
    };
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      el.close();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={heading}>
      <div className="spread dialogHead">
        <h2>{heading}</h2>
        <button className="plain" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Editor({ kind, child, source, initial, close }) {
  const app = useApp();
  const [d, set] = useState(() => ({
    ...defaults(kind, app, child, source),
    ...initial,
  }));
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [id, choose] = useState(child?.id || 0);
  const c = app.children.find((x) => x.id === id);
  const global = [
    "Profile",
    "Promote",
    "Account",
    "Template",
    "Programmes",
  ].includes(kind);
  const template = source || app.current.find((t) => t.uid === d.template);
  function update(k, v) {
    let delta = { [k]: v };
    const e = app.current.find((x) => x.uid === v);
    if (k === "stage" && v === "Baseline") delta.baseline = "";
    if (
      k === "domain" &&
      ["Assessment", "IEP"].includes(kind) &&
      (!d.area || d.area === reportArea(d.domain))
    )
      delta.area = iepAreas.includes(reportArea(v)) ? reportArea(v) : "";
    if (k === "baseline" && e && kind === "Assessment")
      Object.assign(delta, pick(e, "domain skill measure"), {
        unit: e.unit || "",
        score: "",
      });
    if (k === "baseline" && e && kind === "IEP")
      delta = {
        ...delta,
        ...pick(e, "skill domain"),
        ...Object.fromEntries(
          ["support", "area", "customArea", "subarea", "evaluationMethod"].map(
            (key) => [key, e[key] || ""],
          ),
        ),
        present: baselineText(e),
        strengths: e.strengths || "",
        background: c.reason || "",
        input: c.concerns || "",
      };
    if (k === "measure") {
      delta.score = "";
    }
    if (k === "template") delta.answers = Array(list(e?.items).length).fill("");
    if (k === "goal" && e)
      Object.assign(
        delta,
        pick(e, "domain programme owner frequency duration"),
      );
    set({ ...d, ...delta });
  }
  async function submit(ev) {
    ev.preventDefault();
    wait(true);
    fail("");
    try {
      let data = { ...d };
      delete data.clinicalLoaded;
      let req = {
        action: "save",
        kind,
        id,
        uid: source?.uid,
        seq: source?.seq,
        data,
      };
      if (kind === "IEP")
        data.status = ev.nativeEvent.submitter?.value || "Draft";
      if (kind === "Profile" || kind === "Promote") {
        const { pin, carry, ...profile } = data;
        req = {
          action: kind.toLowerCase(),
          id: source?.id,
          data: profile,
          pin,
          carry: carry === "Yes",
          revision: source?.revision,
        };
      }
      if (kind === "Account") req = { action: "account", id: source?.id, data };
      if (kind === "Document") {
        const f = data.file;
        if (f.size > 2000000) throw Error("File exceeds 2 MB.");
        const bytes = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result.split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(f);
        });
        req = {
          action: "upload",
          id,
          data: { filename: f.name, category: d.category },
          bytes,
        };
      }
      const result = await app.save(req);
      close();
      if (result.id) app.go("Children", result.id);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function field(item) {
    if (item === "$checklist")
      return (
        template && (
          <div className="wide stack" key="checklist">
            <p>{template.description}</p>
            {list(template.items).map((item, i) => (
              <label key={i}>
                {item}
                <select
                  value={d.answers?.[i] || ""}
                  onChange={(e) => {
                    const a = [...d.answers];
                    a[i] = e.target.value;
                    update("answers", a);
                  }}
                >
                  <option value="">Pending</option>
                  {list(template.scale).map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
            ))}
            <small>
              {d.answers?.filter(Boolean).length || 0} of{" "}
              {list(template.items).length} completed. Screening is for
              educational planning only.
            </small>
          </div>
        )
      );
    if (item[0] === "#")
      return (
        <h3 className="wide" key={item}>
          {item.slice(1)}
        </h3>
      );
    const [raw, label, type = "text", multi] = Array.isArray(item)
      ? item
      : item.split("|");
    const k = raw.replace("*", ""),
      required = raw.endsWith("*");
    const props = {
      required,
      value: d[k] || "",
      onChange: (e) => update(k, e.target.value),
      name: k,
    };
    if (multi)
      return (
        <fieldset key={k} className="wide">
          <legend>{label}</legend>
          {type.map((o) => (
            <label key={o}>
              <input
                type="checkbox"
                checked={d[k]?.includes(o) || false}
                onChange={(e) =>
                  update(
                    k,
                    e.target.checked
                      ? [...(d[k] || []), o]
                      : d[k].filter((x) => x !== o),
                  )
                }
              />
              {o}
            </label>
          ))}
        </fieldset>
      );
    return (
      <label
        key={k}
        className={type === "area" || type === "file" ? "wide" : ""}
      >
        {label || pretty(k)}
        {required ? " *" : ""}
        {Array.isArray(type) ? (
          <select {...props}>
            <option value="">
              {type.length ? "Select…" : "No eligible records"}
            </option>
            {type.map((o) =>
              Array.isArray(o) ? (
                <option value={o[0]} key={o[0]}>
                  {o[1]}
                </option>
              ) : (
                <option key={o}>{o}</option>
              ),
            )}
          </select>
        ) : type === "area" ? (
          <textarea rows={k === "items" || k === "scale" ? 6 : 3} {...props} />
        ) : type === "file" ? (
          <input
            required
            type="file"
            accept=".png,.jpg,.jpeg,.pdf"
            onChange={(e) => update(k, e.target.files[0])}
          />
        ) : type === "pin" ? (
          <input
            type="password"
            autoComplete="new-password"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            {...props}
          />
        ) : (
          <input
            {...props}
            type={type}
            step="any"
            min={type === "number" ? 0 : undefined}
          />
        )}
      </label>
    );
  }
  const heading =
    kind === "Profile"
      ? source
        ? "Edit profile"
        : "Register child"
      : kind === "Promote"
        ? "Promote to " + yearLabel(app.year + 1)
        : kind === "IEPPeriod"
          ? "IEP dates and review frequency"
          : kind === "Feedback"
            ? "Share feedback"
            : (source ? "Edit " : "New ") +
              ({
                IEP: "IEP goal",
                Template: "checklist",
                Screening: "screening",
                Account: "account",
              }[kind] || kind.toLowerCase());
  return (
    <Dialog heading={heading} close={close}>
      <form
        className={kind === "Profile" ? "noPrint" : undefined}
        onSubmit={submit}
      >
        <div className="fields">
          {!global &&
            (child ? (
              <h3 className="wide">
                {child.name} · {child.grade}
              </h3>
            ) : (
              <label className="wide">
                Child *
                <select
                  required
                  value={id || ""}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    choose(n);
                    set({
                      ...defaults(
                        kind,
                        app,
                        app.children.find((x) => x.id === n),
                      ),
                      ...initial,
                    });
                  }}
                >
                  <option value="">Select a child…</option>
                  {app.children.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.name} · {x.grade}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          {(global || id > 0) &&
            schema(
              kind,
              { ...app, clinicalLoaded: initial?.clinicalLoaded === true },
              d,
              source,
              c,
            ).map(field)}
        </div>
        <div className="actions">
          {error && <p role="alert">{error}</p>}
          <button type="button" className="outline" onClick={close}>
            Cancel
          </button>
          {kind === "IEP" ? (
            <>
              <button className="outline" value="Draft" disabled={busy}>
                Save draft
              </button>
              <button value="In review" disabled={busy}>
                Submit for review
              </button>
            </>
          ) : (
            <button disabled={busy}>
              {busy
                ? "Saving…"
                : kind === "Profile" && !source
                  ? "Register child"
                  : kind === "Screening"
                    ? "Save checklist"
                    : "Save"}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
