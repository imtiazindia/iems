import React, { useState } from "react";
import { Printer, Download, CalendarDays, ArrowLeft, Plus } from "lucide-react";
import { specialist, code } from "../shared";
import {
  buildIEP,
  reportTitle,
  goalHead,
  signHead,
  signRows,
  before,
  after,
  lines,
} from "./iep-model";
import { exportIEP } from "./iep-export";
import { api, useApp, Table } from "./state";
import "./iep.css";

function Grid({ head, rows }) {
  return (
    <table className={head === signHead ? "iepSign" : "iepGrid"}>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((value, j) => (
              <td key={j} data-field={head[j]}>
                {value || (head === goalHead ? "Not recorded" : "")}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Meta({ pairs }) {
  return (
    <dl>
      {pairs.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "Not recorded"}</dd>
        </div>
      ))}
    </dl>
  );
}
function Sheet({ model }) {
  return (
    <article className="iepPaper">
      <h1>{reportTitle}</h1>
      <p className="iepStamp">{model.subtitle}</p>
      <Meta pairs={model.header} />
      {model.ageDate !== model.generated && <p>Age at {model.ageDate}</p>}
      <h3>Duration of Goals</h3>
      <Meta pairs={model.periods} />
      {model.areas.map((area, i) => (
        <div
          key={area.name}
          className={i === model.areas.length - 1 ? "iepLast" : ""}
        >
          <section className="iepArea">
            <h2>{area.name}</h2>
            {!area.targets.length ? (
              <p>No goal included in this report.</p>
            ) : (
              <>
                {before.map(([label, key]) => (
                  <section className="iepBox" key={key}>
                    <h3>{label}</h3>
                    <ul>
                      {lines(area, key).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </section>
                ))}
                <Grid
                  head={goalHead}
                  rows={area.targets.map((t) => t.values)}
                />
                {after.map(([label, key]) => (
                  <div className="iepText" key={key}>
                    <h3>{label}</h3>
                    {lines(area, key).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                ))}
              </>
            )}
          </section>
          {i === model.areas.length - 1 && (
            <div className="iepSignoff">
              <h3>{model.signLabel}</h3>
              <Grid head={signHead} rows={signRows(model)} />
            </div>
          )}
        </div>
      ))}
    </article>
  );
}
function Readiness({ select }) {
  const { children, entries, people } = useApp();
  const [search, query] = useState(""),
    [filter, choose] = useState("All profiles"),
    [limit, show] = useState(30);
  const reviews = React.useMemo(() => {
    const byChild = new Map();
    for (const e of entries) {
      if (!byChild.has(e.student)) byChild.set(e.student, []);
      byChild.get(e.student).push(e);
    }
    return children.map((child) => {
      const rows = byChild.get(child.id) || [];
      const model = buildIEP({ child, entries: rows, people, mode: "working" });
      const state = !model.goals.length
        ? "No goals"
        : model.issues.length
          ? "Missing details"
          : model.pending.length
            ? "Pending approval"
            : "Team review";
      return {
        id: child.id,
        row: [
          child.name + " · " + code(child.id),
          child.grade,
          model.header[7][1] || "Unassigned",
          model.goals.length,
          model.pending.length,
          state,
        ],
      };
    });
  }, [children, entries, people]);
  const matches = reviews.filter(
    ({ row }) =>
      (filter === "All profiles" || row.at(-1) === filter) &&
      row
        .slice(0, 3)
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="panel stack noPrint">
      <h2>IEP review list</h2>
      <p>
        Checks the latest working goals for this academic year. Select a child
        to see the approved report or switch to the working copy. A profile
        without goals may still be under assessment.
      </p>
      <div className="iepOptions">
        <label>
          Find a child, ID, grade or educator
          <input
            type="search"
            value={search}
            onChange={(e) => {
              query(e.target.value);
              show(30);
            }}
          />
        </label>
        <label>
          Review status
          <select
            value={filter}
            onChange={(e) => {
              choose(e.target.value);
              show(30);
            }}
          >
            {[
              "All profiles",
              "No goals",
              "Missing details",
              "Pending approval",
              "Team review",
            ].map((k) => (
              <option key={k} value={k}>
                {k} (
                {k === "All profiles"
                  ? reviews.length
                  : reviews.filter((r) => r.row.at(-1) === k).length}
                )
              </option>
            ))}
          </select>
        </label>
      </div>
      <Table
        head={[
          "Child",
          "Class",
          "Special educator",
          "Goals",
          "Unapproved",
          "Review status",
        ]}
        rows={matches.slice(0, limit).map((m) => m.row)}
        click={(i) => {
          select(String(matches[i].id));
          window.scrollTo(0, 0);
        }}
        empty="No matching profiles."
      />
      {matches.length > limit && (
        <button className="outline" onClick={() => show(limit + 30)}>
          Show more ({matches.length - limit} remaining)
        </button>
      )}
    </section>
  );
}
export default function IEP({ child, select }) {
  const { me, entries, people, year, writable, edit, detail, go } = useApp();
  const [mode, setMode] = useState("approved"),
    [includeEmpty, include] = useState(true),
    [error, fail] = useState("");
  if (!child) return <Readiness select={select} />;
  const model = buildIEP({ child, entries, people, mode, includeEmpty });
  const canEdit = specialist(me) && writable;
  const exportFile = async (format) => {
    try {
      fail("");
      await api("export", {
        report: format + " · IEP · " + code(child.id) + " · " + mode,
        year,
      });
      await exportIEP(model, child, format);
    } catch (e) {
      fail(e.message);
    }
  };
  return (
    <div className="iepReport stack">
      <section className="panel stack noPrint">
        <div className="spread">
          <button className="link" onClick={() => go("Children", child.id)}>
            <ArrowLeft size={17} />
            {child.name}
          </button>
          {canEdit && (
            <div className="row">
              <button
                className="outline"
                onClick={() => edit("IEPPeriod", child, model.plan)}
              >
                <CalendarDays size={18} />
                Plan dates
              </button>
              <button
                onClick={() => {
                  setMode("working");
                  edit("IEP", child);
                }}
              >
                <Plus size={18} />
                New IEP goal
              </button>
            </div>
          )}
        </div>
        <div className="iepOptions">
          <label>
            Goal versions
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="approved">Latest approved versions</option>
              <option value="working">Working copy · latest versions</option>
            </select>
          </label>
          <label className="iepToggle">
            <input
              type="checkbox"
              checked={includeEmpty}
              onChange={(e) => include(e.target.checked)}
            />
            Show all six template areas
          </label>
        </div>
        {model.pending.length > 0 && mode === "approved" && (
          <p>
            {model.pending.length} goal(s) have unapproved changes. Only
            previously approved versions appear here. Switch to the working copy
            to review changes.
          </p>
        )}
        {model.issues.length > 0 && (
          <details className="iepGaps">
            <summary>
              {model.issues.length} item(s) to review before signing
            </summary>
            <ul>
              {model.issues.map((text, i) => (
                <li key={i}>{text}</li>
              ))}
            </ul>
            <p>
              Use Plan dates for time periods, the child profile for enrolment
              and assignments, and IEP goals for area-specific details.
            </p>
          </details>
        )}
        {model.goals.length > 0 && (
          <details>
            <summary>Goal records and evidence</summary>
            <p>
              Open a goal to see the saved version. The report adds the latest
              comparable stage results and the most recent attended session with
              performance or a score per setting. Review this evidence before
              signing.
            </p>
            {model.goals.map((g) => (
              <div key={g.uid}>
                <button className="link" onClick={() => detail(g)}>
                  {g.skill} · {g.status}
                </button>
              </div>
            ))}
          </details>
        )}
        {model.goals.length > 0 && (
          <div className="row">
            <button onClick={() => exportFile("PDF")}>
              <Printer size={18} />
              Print / PDF
            </button>
            <button className="outline" onClick={() => exportFile("RTF")}>
              <Download size={18} />
              Editable IEP
            </button>
            <button className="outline" onClick={() => exportFile("Excel")}>
              Excel
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      {model.goals.length ? (
        <Sheet model={model} />
      ) : (
        <section className="panel stack">
          <h2>
            {mode === "approved" ? "No approved goals yet" : "No goals yet"}
          </h2>
          <p>
            {model.pending.length
              ? "Select the working copy to view draft or submitted goals."
              : "Open the child profile and record a baseline assessment to start the IEP."}
          </p>
        </section>
      )}
    </div>
  );
}
