import React, { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Download, Plus } from "lucide-react";
import { assessmentDocuments, yearLabel, today } from "../shared";
import { api, fmt, staffName, useApp, downloadFile } from "./state";
import { baselineText } from "./iep-model";
import "./proposal.css";

function DownloadReport({ file }) {
  const { year } = useApp();
  const [error, fail] = useState("");
  return (
    <>
      <button
        type="button"
        className="link"
        aria-label={"Download " + file.filename}
        onClick={() => downloadFile(file, year).catch((e) => fail(e.message))}
      >
        <Download size={17} /> {file.filename}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function Evidence({ c, prior, run, cancel }) {
  const { current, people, files, edit } = useApp();
  const rows = current.filter((e) => e.student === c.id);
  const bases = rows.filter(
    (e) =>
      e.kind === "Assessment" &&
      e.stage === "Baseline" &&
      e.date <= today() &&
      ["Administrator", "Special Educator"].includes(
        people.find((person) => person.id === e.author)?.role,
      ),
  );
  const reports = files.filter(
    (f) => f.student === c.id && assessmentDocuments.includes(f.category),
  );
  const [chosen, select] = useState(
    () => prior?.items.map((i) => i.goal.baseline) || [],
  );
  const [links, update] = useState(
    () => prior?.items.flatMap((i) => i.reports) || [],
  );
  function change(at, delta) {
    update(
      links.map((item, index) => (at === index ? { ...item, ...delta } : item)),
    );
  }
  function add(file) {
    update([
      ...links,
      { file, findings: "", baseline: chosen.length === 1 ? chosen[0] : "" },
    ]);
  }
  function generate() {
    if (
      prior &&
      !window.confirm(
        "Regenerating replaces your current draft edits. Continue?",
      )
    )
      return;
    run(prior ? "regenerate" : "generate", {
      baselines: chosen,
      sources: links,
    });
  }
  return (
    <div className="proposalGrid">
      <section className="paper">
        <div className="spread">
          <h2>External reports</h2>
          <button
            className="link"
            onClick={() =>
              edit("Document", c, null, { category: "External assessment" })
            }
          >
            <Plus size={16} /> Upload report
          </button>
        </div>
        <p className="restricted">
          Restricted to the assigned special educator and HoD
        </p>
        {!reports.length && (
          <p>Upload a PDF or scan, or start with internal assessments alone.</p>
        )}
        {reports.map((file) => {
          const selected = links.some((s) => s.file === file.id);
          return (
            <div key={file.id} className="source">
              <label className="choice">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() =>
                    selected
                      ? update(links.filter((s) => s.file !== file.id))
                      : add(file.id)
                  }
                />
                <span>
                  {file.filename}
                  <small>
                    {file.category} · {fmt(file.at)}
                  </small>
                </span>
              </label>
              {selected && (
                <>
                  <DownloadReport file={file} />
                  <p>
                    Enter only teaching guidance suitable for the classroom.
                    This text becomes an editable strategy. Leave out clinical
                    details.
                  </p>
                  {links.map(
                    (link, index) =>
                      link.file === file.id && (
                        <div key={index} className="sheetFields">
                          <label>
                            Teaching findings from this report
                            <textarea
                              rows="3"
                              maxLength={2000}
                              value={link.findings}
                              onChange={(e) =>
                                change(index, { findings: e.target.value })
                              }
                            />
                          </label>
                          <label>
                            Apply to
                            <select
                              value={link.baseline}
                              onChange={(e) => {
                                const baseline = e.target.value;
                                change(index, { baseline });
                                if (baseline && !chosen.includes(baseline))
                                  select([...chosen, baseline]);
                              }}
                            >
                              <option value="">Select a baseline</option>
                              {bases.map((a) => (
                                <option key={a.uid} value={a.uid}>
                                  {a.skill} · {fmt(a.date)}
                                </option>
                              ))}
                            </select>
                          </label>
                          {links.filter((s) => s.file === file.id).length >
                            1 && (
                            <button
                              className="link"
                              onClick={() =>
                                update(links.filter((_, i) => i !== index))
                              }
                            >
                              Remove link
                            </button>
                          )}
                        </div>
                      ),
                  )}
                  {links.filter((s) => s.file === file.id).length <
                    bases.length && (
                    <button className="link" onClick={() => add(file.id)}>
                      + Link another assessment
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </section>
      <section className="paper">
        <div className="spread">
          <h2>Internal assessments</h2>
          <button className="link" onClick={() => edit("Assessment", c)}>
            <Plus size={16} /> Record baseline
          </button>
        </div>
        <p>
          Select one baseline per goal. The latest comparable follow-up is
          included automatically.
        </p>
        {!bases.length && (
          <p>
            Record a baseline as the administrator or assigned special educator
            to continue.
          </p>
        )}
        {bases.map((a) => {
          const goals = rows.filter(
            (g) => g.kind === "IEP" && g.baseline === a.uid,
          );
          const blocked =
            goals.length > 1 ||
            (goals.length === 1 && goals[0].status !== "Approved");
          return (
            <label className="choice source" key={a.uid}>
              <input
                type="checkbox"
                disabled={blocked}
                checked={chosen.includes(a.uid)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...chosen, a.uid]
                      : chosen.filter((id) => id !== a.uid),
                  )
                }
              />
              <span>
                {a.skill}
                <small>
                  {a.domain} · {fmt(a.date)} · {baselineText(a)}
                </small>
                {blocked ? (
                  <small>
                    Resolve multiple or pending goals in IEPs first.
                  </small>
                ) : (
                  goals.length > 0 && <small>Revises an existing goal</small>
                )}
              </span>
            </label>
          );
        })}
        <button disabled={!chosen.length} onClick={generate}>
          {prior ? "Regenerate draft" : "Generate draft"}
        </button>
        {prior && (
          <button className="outline" onClick={cancel}>
            Keep current draft
          </button>
        )}
      </section>
    </div>
  );
}

const primary = [
  ["longTerm", "Long-term goal"],
  ["shortTerm", "Short-term goal"],
  ["strategy", "Teaching strategy"],
];
const extra = [
  ["present", "Present level"],
  ["strengths", "Strengths"],
  ["criterion", "Measurement criteria"],
  ["accommodations", "Accommodations"],
  ["resources", "Resources"],
  ["familySummary", "Parent-friendly summary"],
  ["evaluationMethod", "Evaluation method"],
  ["attempts", "Opportunities per check", "number"],
  ["targetCount", "Successful attempts required", "number"],
  ["targetChecks", "Consecutive checks", "number"],
  ["owner", "Responsible professional", "text"],
  ["programme", "Programme", "text"],
  ["review", "Review date", "date"],
];
function Sources({ item }) {
  const { current, people } = useApp();
  const assessments = [...new Set([item.goal.baseline, item.evidence])]
    .map((uid) => current.find((a) => a.uid === uid))
    .filter(Boolean);
  return (
    <div className="proposalSources">
      {assessments.map((a) => (
        <p key={a.uid}>
          <b>{a.stage}</b> · {fmt(a.date)} · {staffName(people, a.author)}
          <br />
          {baselineText(a)}
        </p>
      ))}
      {item.reports.map((report) => (
        <div key={report.file}>
          <DownloadReport
            file={{ id: report.file, filename: report.filename }}
          />
          <p>{report.findings}</p>
        </div>
      ))}
    </div>
  );
}
function Draft({ plan, run, back }) {
  const [index, choose] = useState(0);
  const [goals, set] = useState(() => plan.items.map((i) => i.goal));
  const reviewing = plan.status === "In review";
  const goal = goals[index];
  const { current } = useApp();
  const shared =
    current.find((e) => e.uid === plan.items[index].uid)?.shared === "Yes";
  function move(n) {
    choose(n);
    window.scrollTo(0, 0);
  }
  function field([key, label, type]) {
    const settings = {
      name: key,
      value: goal[key] || "",
      onChange: (e) =>
        set(
          goals.map((g, i) =>
            i === index ? { ...g, [key]: e.target.value } : g,
          ),
        ),
    };
    return (
      <label key={key}>
        {label}
        {type ? (
          <input
            type={type}
            min={type === "date" ? today() : type === "number" ? 1 : undefined}
            {...settings}
          />
        ) : (
          <textarea
            rows={key === "strategy" ? 4 : 3}
            maxLength={6000}
            {...settings}
          />
        )}
      </label>
    );
  }
  return (
    <section className="paper draftPaper">
      <div className="spread">
        <b className="overline">
          Goal {index + 1} of {goals.length}
        </b>
        <div className="row">
          {index > 0 && (
            <button className="link" onClick={() => move(index - 1)}>
              Previous
            </button>
          )}
          {index < goals.length - 1 && (
            <button className="link" onClick={() => move(index + 1)}>
              Next <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
      <h2>{goal.skill}</h2>
      <Sources item={plan.items[index]} />
      <p>
        Check each suggested target, teaching strategy and review date against
        the child’s needs before submission.{" "}
        {shared &&
          "The family will see the approved short-term goal and parent-friendly summary."}
      </p>
      {primary.map(field)}
      <details key={index}>
        <summary>Criteria, supports and review date</summary>
        <div className="moreFields">{extra.map(field)}</div>
      </details>
      <div className="decisionActions">
        <button
          className={reviewing ? "" : "outline"}
          onClick={() => run("save", { goals })}
        >
          {reviewing ? "Save changes" : "Save draft"}
        </button>
        {!reviewing && (
          <button onClick={() => run("submit", { goals })}>
            Submit to HoD
          </button>
        )}
        <button
          className="link"
          onClick={() => {
            const unsaved = goals.some(
              (goal, i) =>
                JSON.stringify(goal) !== JSON.stringify(plan.items[i].goal),
            );
            if (!unsaved || window.confirm("Discard unsaved goal edits?"))
              back();
          }}
        >
          {reviewing ? "Cancel edits" : "Change evidence"}
        </button>
      </div>
    </section>
  );
}
function Review({ plan, run, edit, restart }) {
  const { me, writable, current } = useApp();
  const [reason, set] = useState("");
  const pending = plan.status === "In review";
  const admin = me.role === "Administrator";
  return (
    <div className="proposalGrid">
      <section className="paper">
        <b className="overline">
          Version {plan.version} · {plan.items.length}{" "}
          {plan.items.length === 1 ? "goal" : "goals"}
        </b>
        {plan.items.map((item) => {
          const g = item.goal;
          const original = current.find((row) => row.uid === item.uid);
          return (
            <div className="source" key={item.uid}>
              <h2>{g.skill}</h2>
              <p>{g.shortTerm}</p>
              <small>
                Review {fmt(g.review)} ·{" "}
                {original?.shared === "Yes"
                  ? "Outcome shared with family"
                  : "Internal goal"}
              </small>
              <details>
                <summary>View evidence and goal</summary>
                <Sources item={item} />
                <dl>
                  {[...primary, ...extra].map(
                    ([key, label]) =>
                      g[key] && (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>{key === "review" ? fmt(g[key]) : g[key]}</dd>
                        </div>
                      ),
                  )}
                </dl>
              </details>
            </div>
          );
        })}
      </section>
      <section className="paper">
        <h2>HoD decision</h2>
        {pending ? (
          <>
            <p>
              The current plan stays active until approval. A denial closes this
              proposal. Other goals stay unchanged.
            </p>
            {admin && writable ? (
              <>
                <label>
                  Reason required for denial
                  <textarea
                    rows="3"
                    maxLength={2000}
                    placeholder="Enter decision notes…"
                    value={reason}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                <button onClick={() => run("approve")}>
                  Approve &amp; activate
                </button>
                <div className="decisionActions">
                  <button className="outline" onClick={edit}>
                    Edit draft
                  </button>
                  <button
                    className="outline deny"
                    onClick={() => run("deny", { reason })}
                  >
                    Deny
                  </button>
                </div>
              </>
            ) : (
              <p>Awaiting the administrator’s decision.</p>
            )}
          </>
        ) : (
          <>
            {plan.status === "Approved" ? (
              <p>
                Approved and activated. The approved goals are available in the
                child overview and printable IEP.
              </p>
            ) : (
              <>
                <p>Denied. The active plan was unchanged.</p>
                <p>
                  <b>Reason</b> · {plan.reason}
                </p>
              </>
            )}
            {writable && <button onClick={restart}>New proposal</button>}
          </>
        )}
      </section>
    </div>
  );
}

export default function Proposal({ child: c, close }) {
  const { save, writable, people, me } = useApp();
  const [record, setRecord] = useState(null);
  const [mode, setMode] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [history, setHistory] = useState([]);
  const plan = record?.plan;
  useEffect(() => {
    let active = true;
    api("iepProposal", { id: c.id, year: c.year, operation: "read" })
      .then((result) => {
        if (active) {
          setRecord(result);
          setHistory(result.decisions);
        }
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [c.id, c.year]);
  function display(next) {
    setMode(next);
    fail("");
    window.scrollTo(0, 0);
  }
  async function run(operation, body = {}) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      const result = await save({
        action: "iepProposal",
        operation,
        id: c.id,
        seq: record.seq,
        ...body,
      });
      setRecord(result);
      if (["approve", "deny"].includes(operation))
        setHistory([
          {
            status: result.plan.status,
            at: new Date(),
            reason: result.plan.reason,
            author: me.id,
          },
          ...history,
        ]);
      display("");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const evidence = !plan || mode === "new" || mode === "evidence";
  return (
    <div className="proposal noPrint">
      <button className="link" onClick={close} disabled={busy}>
        <ArrowLeft size={17} /> Child overview
      </button>
      <header className="spread">
        <div>
          <h1>IEP proposal</h1>
          <p>
            {c.name} · {c.grade}
            {c.section} · {yearLabel(c.year)}
          </p>
        </div>
        {record && <span>{evidence ? "Evidence" : plan.status}</span>}
      </header>
      {record ? (
        <fieldset disabled={busy} aria-busy={busy}>
          {evidence ? (
            writable ? (
              <Evidence
                c={c}
                prior={mode === "evidence" ? plan : null}
                run={run}
                cancel={() => display("")}
              />
            ) : (
              <p>No proposal for this year.</p>
            )
          ) : plan.status === "Draft" || mode === "edit" ? (
            <Draft
              plan={plan}
              run={run}
              back={() => display(mode === "edit" ? "" : "evidence")}
            />
          ) : (
            <Review
              plan={plan}
              run={run}
              edit={() => display("edit")}
              restart={() => display("new")}
            />
          )}
        </fieldset>
      ) : (
        !error && <p role="status">Loading proposal…</p>
      )}
      {error && (
        <p className="proposalError" role="alert">
          {error}
        </p>
      )}
      {history.length > 0 && (
        <details className="paper">
          <summary>Decision history</summary>
          {history.map((entry, i) => (
            <p key={i}>
              {fmt(entry.at)} · {entry.status} ·{" "}
              {staffName(people, entry.author)}{" "}
              {entry.reason && " — " + entry.reason}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
