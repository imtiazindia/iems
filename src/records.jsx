import React, { useState } from "react";
import {
  Plus,
  ChevronRight,
  Printer,
  Download,
  Check,
  ArrowLeft,
  Search,
  Upload,
  PenLine,
} from "lucide-react";
import {
  today,
  allowed,
  clinicalAccess,
  classroom,
  specialist,
  clinician,
  team,
  list,
  code,
  title,
  stages,
} from "../shared";
import {
  useApp,
  pretty,
  fmt,
  staffName,
  Table,
  Avatar,
  Heading,
  Empty,
  downloadFile,
} from "./state";
import Proposal from "./proposal";
import ChildOverview from "./child-overview";
import { editablePlan } from "./plan";
import { baselineText } from "./iep-model";
import { Dialog, strip } from "./forms";

export const modules = {
  Referrals: ["Referral"],
  Checklists: ["Screening", "Template"],
  Assessments: ["Assessment"],
  IEPs: ["IEP"],
  Interventions: ["Session", "Plan", "Accommodation"],
  Meetings: ["Meeting"],
  Feedback: ["Feedback"],
};
const names = {
  Template: "Checklist library",
  Screening: "Screenings",
  IEP: "IEP goals",
  Plan: "Intervention plans",
  Session: "Sessions",
  Accommodation: "Accommodations",
  Feedback: "Feedback",
  Counselling: "Counselling",
};
const label = (k) => names[k] || k + "s";
export function Create({ kind, child }) {
  const { me, edit, writable } = useApp();
  return writable && allowed(me, kind) ? (
    <button onClick={() => edit(kind, child)}>
      <Plus size={20} />
      {{
        Template: "New checklist",
        IEP: "New IEP goal",
        Session: "Record session",
        Feedback: "Share feedback",
      }[kind] || "New " + kind.toLowerCase()}
    </button>
  ) : null;
}
function Tabs({ items, tab, set }) {
  return (
    <div className={items.length > 3 ? "tabs sections" : "tabs"}>
      {items.length > 3 && (
        <label>
          Child records
          <select value={tab} onChange={(ev) => set(ev.target.value)}>
            {items.map((k) => (
              <option value={k} key={k}>
                {label(k)}
              </option>
            ))}
          </select>
        </label>
      )}
      {items.map((k) => (
        <button
          aria-pressed={tab === k}
          className={tab === k ? "selected" : ""}
          key={k}
          onClick={() => set(k)}
        >
          {label(k)}
        </button>
      ))}
    </div>
  );
}
export function Records({ page, child }) {
  const { me, current, children, detail } = useApp();
  const types =
    !child && classroom(me) && page === "Interventions"
      ? ["Accommodation"]
      : child
        ? [
            "Referral",
            ...(!classroom(me) ? ["Screening", "Assessment"] : []),
            "IEP",
            ...(!classroom(me) ? ["Plan", "Session"] : []),
            "Accommodation",
            "Feedback",
            "Meeting",
            ...(clinician(me) ? ["Counselling"] : []),
          ]
        : modules[page];
  const [tab, set] = useState(types[0]),
    [search, filter] = useState("");
  const rows = current
    .filter((e) => e.kind === tab && (!child || e.student === child.id))
    .map((e) => ({
      ...e,
      childName: children.find((c) => c.id === e.student)?.name || "",
    }))
    .filter((e) =>
      JSON.stringify(Object.values(e))
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .reverse();
  return (
    <>
      {!child && (
        <Heading name={page}>
          <Create kind={tab} />
        </Heading>
      )}
      <section className="panel stack">
        {types.length > 1 && (
          <Tabs
            items={types}
            tab={tab}
            set={(k) => {
              set(k);
              filter("");
            }}
          />
        )}
        <div className="spread">
          <h2>
            {label(tab)} ({rows.length})
          </h2>
          {child ? (
            <Create kind={tab} child={child} />
          ) : (
            <input
              type="search"
              placeholder="Search records"
              aria-label="Search records"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          )}
        </div>
        <Table
          head={[
            ...(!child && tab !== "Template" ? ["Child"] : []),
            "Details",
            tab === "Template" ? "Domain" : "Date",
            "Status or stage",
            "",
          ]}
          rows={rows.map((e) => [
            ...(!child && tab !== "Template" ? [<b>{e.childName}</b>] : []),
            title(e),
            tab === "Template" ? e.domain : fmt(e.date),
            <span className="tag">
              {e.status ||
                e.stage ||
                e.attendance ||
                e.type ||
                e.category ||
                (e.kind === "Template"
                  ? list(e.items).length + " skills"
                  : "Recorded")}
            </span>,
            <ChevronRight size={18} />,
          ])}
          click={(i) => detail(current.find((e) => e.seq === rows[i].seq))}
        />
      </section>
    </>
  );
}
export function Info({ data }) {
  const { people, entries } = useApp();
  function display(k, v) {
    if (team.includes(k) || k === "author") return staffName(people, v);
    if (["goal", "baseline", "template", "previous"].includes(k))
      return (
        title(entries.find((e) => e.uid === v) || {}) || "Prior year record"
      );
    if (Array.isArray(v)) return v.join(", ");
    if (/^\d{4}-\d\d-\d\d$/.test(v)) return fmt(v);
    return v;
  }
  return (
    <dl>
      {Object.entries(data)
        .filter(
          ([k, v]) =>
            v &&
            k !== "answers" &&
            k !== "file" &&
            k !== "id" &&
            k !== "revision" &&
            k !== "year",
        )
        .map(([k, v]) => (
          <div key={k}>
            <dt>{pretty(k)}</dt>
            <dd>{display(k, v)}</dd>
          </div>
        ))}
    </dl>
  );
}
export function Detail({ record, close }) {
  const {
    current,
    children,
    me,
    entries,
    save,
    edit,
    detail,
    go,
    writable,
    people,
  } = useApp();
  const c = children.find((x) => x.id === record.student);
  const versions = entries.filter((x) => x.uid === record.uid);
  const [index, set] = useState(
    versions.findIndex((x) => x.seq === record.seq),
  );
  const e = versions[index] || record,
    k = e.kind;
  const [error, fail] = useState(""),
    [decision, comment] = useState("");
  const active = writable && current.some((r) => r.seq === e.seq);
  const editable =
    active &&
    allowed(me, k) &&
    !["Assessment", "Session", "Feedback", "Counselling"].includes(k) &&
    !(k === "Screening" && e.status === "Complete") &&
    !(k === "Referral" && classroom(me));
  async function decide(status) {
    try {
      await save({
        action: "save",
        id: c.id,
        kind: k,
        uid: e.uid,
        seq: e.seq,
        data: { ...strip(e), status, decision },
      });
      close();
    } catch (err) {
      fail(err.message);
    }
  }
  const baseline = k === "Assessment" && e.stage === "Baseline";
  const summary = strip(e);
  if (k === "Screening") {
    delete summary.items;
    delete summary.scale;
  }
  return (
    <Dialog
      heading={k === "IEP" ? "Individualised education plan" : pretty(k)}
      close={close}
    >
      <div className="pad stack">
        {c && (
          <div>
            <h2>{c.name}</h2>
            <p>
              {code(c.id)} · {c.grade} {c.section}
            </p>
          </div>
        )}
        {versions.length > 1 && (
          <label className="noPrint">
            Version
            <select value={index} onChange={(ev) => set(+ev.target.value)}>
              {versions.map((v, i) => (
                <option key={v.seq} value={i}>
                  {i + 1} · {v.status || v.name} · {fmt(v.at)}
                </option>
              ))}
            </select>
          </label>
        )}
        <Info data={{ ...summary, author: e.author }} />
        {k === "Screening" && (
          <Table
            head={["Indicator", "Observation rating"]}
            rows={list(e.items).map((s, i) => [s, e.answers[i] || "Pending"])}
          />
        )}
        {active &&
          k === "IEP" &&
          e.status === "In review" &&
          me.role === "Administrator" && (
            <div className="noPrint stack">
              <label>
                Review comments
                <textarea
                  value={decision}
                  onChange={(ev) => comment(ev.target.value)}
                />
              </label>
              <div className="row">
                <button onClick={() => decide("Approved")}>
                  <Check /> Approve
                </button>
                <button className="outline" onClick={() => decide("Returned")}>
                  Return for revision
                </button>
              </div>
            </div>
          )}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="actions">
        <button className="outline" onClick={() => window.print()}>
          <Printer size={17} />
          {k === "IEP" ? "Print goal" : "Print / PDF"}
        </button>
        {k === "IEP" && !classroom(me) && me.role !== "Family" && (
          <>
            <button
              className="outline"
              onClick={() =>
                editablePlan(c, e, staffName(people, e.author)).catch((err) =>
                  fail(err.message),
                )
              }
            >
              <Download size={17} />
              Editable goal
            </button>
            <button className="outline" onClick={() => go("Reports", c.id)}>
              Full IEP
            </button>
          </>
        )}
        {c && me.role !== "Family" && (
          <button
            className="outline"
            onClick={() => {
              close();
              go("Children", c.id);
            }}
          >
            View profile
          </button>
        )}
        {editable && (
          <button onClick={() => edit(k, c, e)}>
            <PenLine size={17} />
            {k === "IEP" ? "Revise goal" : "Edit"}
          </button>
        )}
        {active &&
          k === "Assessment" &&
          allowed(me, "Assessment") &&
          e.stage !== "Endline" && (
            <button
              onClick={() =>
                edit("Assessment", c, null, {
                  domain: e.domain,
                  skill: e.skill,
                  measure: e.measure,
                  unit: e.unit || "",
                  baseline: e.stage === "Baseline" ? e.uid : e.baseline || "",
                  date: today(),
                  stage: stages[stages.indexOf(e.stage) + 1],
                  score: "",
                  observations: "",
                  due: "",
                })
              }
            >
              Record {e.stage === "Baseline" ? "midline" : "endline"}
            </button>
          )}
        {active && baseline && allowed(me, "IEP") && (
          <button
            onClick={() =>
              edit("IEP", c, null, {
                baseline: e.uid,
                skill: e.skill,
                domain: e.domain,
                present: baselineText(e),
                support: e.support || "",
                strengths: e.strengths || "",
                area: e.area || "",
                subarea: e.subarea || "",
                customArea: e.customArea || "",
                evaluationMethod: e.evaluationMethod || "",
                background: c.reason || "",
                input: c.concerns || "",
              })
            }
          >
            Generate IEP
          </button>
        )}
        {active &&
          k === "IEP" &&
          e.status === "Approved" &&
          allowed(me, "Session") && (
            <button
              onClick={() =>
                edit("Session", c, null, {
                  goal: e.uid,
                  programme: e.programme || c.programmes[0],
                })
              }
            >
              Record session
            </button>
          )}
        {active && k === "Template" && allowed(me, "Screening") && (
          <button
            onClick={() =>
              edit("Screening", null, null, {
                template: e.uid,
                answers: list(e.items).map(() => ""),
              })
            }
          >
            Use checklist
          </button>
        )}
      </div>
    </Dialog>
  );
}
export function Directory() {
  const { children, go, me, writable, edit } = useApp();
  const [query, set] = useState("");
  const rows = children.filter((c) =>
    [c.name, code(c.id), c.grade, c.admission, ...(c.programmes || [])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Heading name="Children" sub={children.length + " assigned profiles"}>
        {specialist(me) && writable && (
          <button onClick={() => edit("Profile")}>
            <Plus />
            Register child
          </button>
        )}
      </Heading>
      <div className="panel stack">
        <label className="search">
          <Search size={20} />
          <input
            type="search"
            placeholder="Search children"
            aria-label="Search by name, ID, grade or programme"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <Table
          head={[
            "Name",
            "Child ID",
            "Grade",
            "Section",
            ...(!classroom(me) ? ["Programmes"] : []),
            "",
          ]}
          rows={rows.map((c, i) => [
            <b>
              <Avatar name={c.name} index={i} />
              {c.name}
            </b>,
            code(c.id),
            c.grade,
            c.section,
            ...(!classroom(me) ? [c.programmes.join(", ")] : []),
            <ChevronRight size={18} />,
          ])}
          click={(i) => go("Children", rows[i].id)}
        />
      </div>
    </>
  );
}
export function Comparison({ entries }) {
  const groups = new Map();
  for (const e of entries
    .filter((r) => r.kind === "Assessment")
    .sort((a, b) => a.date.localeCompare(b.date))) {
    const key = [e.domain, e.skill, e.measure, e.unit]
      .filter(Boolean)
      .join(" · ");
    if (!groups.has(key)) groups.set(key, {});
    groups.get(key)[e.stage] = e;
  }
  return (
    <div className="stack">
      {!groups.size && <Empty>No assessment results yet.</Empty>}
      {[...groups].map(([k, g]) => {
        const max = Math.max(
          1,
          ...Object.values(g).map((e) =>
            e.measure === "Percentage accuracy" ? 100 : Number(e.score) || 0,
          ),
        );
        return (
          <div className="compare" key={k}>
            <b>{k}</b>
            {g.Baseline &&
              g.Baseline.measure === "Percentage accuracy" &&
              ["Midline", "Endline"]
                .filter((s) => g[s])
                .map((s) => (
                  <p key={s}>
                    <small>
                      {s} change from baseline ·{" "}
                      {Number(g[s].score) > Number(g.Baseline.score) ? "+" : ""}
                      {Number(
                        (Number(g[s].score) - Number(g.Baseline.score)).toFixed(
                          2,
                        ),
                      )}{" "}
                      percentage points
                    </small>
                  </p>
                ))}
            {stages.map((stage) => {
              const e = g[stage];
              return (
                <div className="metric" key={stage}>
                  <span>{stage}</span>
                  {e ? (
                    <>
                      <div>
                        {e.measure !== "Qualitative" && (
                          <div className="bar">
                            <div
                              style={{
                                width: (Number(e.score) / max) * 100 + "%",
                              }}
                            />
                          </div>
                        )}
                        <small>
                          {[e.support, e.observations]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </div>
                      <b>
                        {e.score}
                        {e.measure === "Percentage accuracy" ? "%" : ""}
                      </b>
                    </>
                  ) : (
                    <small>Pending</small>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
function Documents({ c }) {
  const { files, year, edit, writable } = useApp();
  const [error, set] = useState("");
  async function download(f) {
    try {
      await downloadFile(f, year);
    } catch (e) {
      set(e.message);
    }
  }
  return (
    <section className="panel stack">
      <div className="spread">
        <h2>Documents</h2>
        {writable && (
          <button className="outline" onClick={() => edit("Document", c)}>
            <Upload size={18} />
            Upload
          </button>
        )}
      </div>
      {files
        .filter((f) => f.student === c.id)
        .map((f) => (
          <button key={f.id} className="link" onClick={() => download(f)}>
            <Download size={17} />
            {f.filename} · {f.category} · {fmt(f.at)}
          </button>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function Profile({ child: c }) {
  const { me, go, current, detail } = useApp();
  const [proposing, showProposal] = useState(false);
  function switchView(value) {
    showProposal(value);
    window.scrollTo(0, 0);
  }
  if (proposing && clinicalAccess(me, c))
    return <Proposal child={c} close={() => switchView(false)} />;
  const entries = current.filter((e) => e.student === c.id),
    goals = entries.filter((e) => e.kind === "IEP"),
    sessions = entries.filter((e) => e.kind === "Session");
  const age = c.dob
    ? Number(today().slice(0, 4)) -
      Number(c.dob.slice(0, 4)) -
      (today().slice(5) < c.dob.slice(5) ? 1 : 0)
    : null;
  return (
    <>
      <button className="link back" onClick={() => go("Children")}>
        <ArrowLeft size={18} />
        Children
      </button>
      {!classroom(me) ? (
        <ChildOverview child={c} onProposal={() => switchView(true)} />
      ) : (
        <Heading
          name={c.name}
          sub={[
            code(c.id),
            c.grade + " " + (c.section || ""),
            age !== null ? age + " years old" : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <button onClick={() => window.print()}>
            <Printer size={18} />
            Print / PDF
          </button>
        </Heading>
      )}
      <section className="panel stack">
        <div className="spread">
          <h2>Child profile</h2>
          <span>{c.programmes?.join(", ")}</span>
        </div>
        {classroom(me) && (
          <p>{[c.strengths, c.interests].filter(Boolean).join(" · ")}</p>
        )}
        <details>
          <summary>Profile details</summary>
          <Info data={c} />
        </details>
      </section>
      <section className="panel stack">
        <h2>Progress</h2>
        <p>
          {goals.filter((e) => e.progress === "Achieved").length} of{" "}
          {goals.length} goals achieved
          {!classroom(me) &&
            " · " +
              sessions.filter((e) => e.attendance === "Present").length +
              " of " +
              sessions.length +
              " sessions attended"}
        </p>
        <details open={classroom(me)}>
          <summary>Goals and assessment history</summary>
          <div className="stack">
            {goals.map((e) => (
              <button key={e.uid} className="link" onClick={() => detail(e)}>
                {e.skill} · {e.progress} · {e.status}
                <ChevronRight size={16} />
              </button>
            ))}
            {!classroom(me) && <Comparison entries={entries} />}
          </div>
        </details>
        {sessions.length > 0 && (
          <details>
            <summary>Intervention history</summary>
            <Table
              head={["Date", "Setting", "Activity", "Attendance", "Results"]}
              rows={sessions
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => [
                  fmt(e.date),
                  e.setting,
                  e.activity,
                  e.attendance,
                  e.performance || e.observations,
                ])}
              click={(i) => detail(sessions[i])}
            />
          </details>
        )}
      </section>
      <Records child={c} />
      {(specialist(me) || clinician(me)) && <Documents c={c} />}
    </>
  );
}
export function Administration() {
  const { people, me, edit, current, programmes, writable } = useApp();
  const record = current.find((r) => r.kind === "Programmes");
  return (
    <>
      <Heading name="Administration">
        {writable && (
          <button onClick={() => edit("Account")}>
            <Plus />
            Add account
          </button>
        )}
      </Heading>
      <div className="panel stack">
        <h2>Staff and parents</h2>
        <Table
          head={["Account", "Role", "Status", ""]}
          rows={people.map((p) => [
            p.name,
            p.role === "Family" ? "Parent" : p.role,
            p.active ? "Active" : "Inactive",
            p.id === me.id ? "" : <PenLine size={18} />,
          ])}
          click={(i) =>
            writable &&
            people[i].id !== me.id &&
            edit("Account", null, people[i])
          }
        />
      </div>
      <div className="panel stack">
        <div className="spread">
          <h2>Programmes</h2>
          {writable && (
            <button onClick={() => edit("Programmes", null, record)}>
              Edit programmes
            </button>
          )}
        </div>
        <p>{programmes.join(" · ")}</p>
      </div>
    </>
  );
}
export function Audit() {
  const { audit, people } = useApp();
  return (
    <>
      <Heading name="Audit log" sub="Latest 300 events · India time" />
      <div className="panel">
        <Table
          head={["When", "User", "Activity", "Record"]}
          rows={audit.map((r) => [
            new Date(r.at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            }),
            staffName(people, r.actor),
            r.action,
            r.target,
          ])}
        />
      </div>
    </>
  );
}
