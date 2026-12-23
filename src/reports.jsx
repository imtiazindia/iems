import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { useApp, Heading, Table, api, fmt, staffName, pretty } from "./state";
import { code, yearLabel, domains, school, team, title, pick } from "../shared";
import { Comparison } from "./records";
import IEP from "./iep";
const iepLabel = "Individualised education plan";
const reports = {
  "Department annual report": "Summary",
  "Programme evaluation": "Programme",
  "Grade-wise distribution": "Grade",
  "Individual child profile": "Profile",
  "Screening report": "Screening",
  "Baseline assessment": "Baseline",
  [iepLabel]: "IEP",
  "Intervention report": "Session",
  "Midline assessment": "Midline",
  "Endline assessment": "Endline",
  "Parent progress": "Parent",
  "Teacher support": "Teacher",
  "Staff workload": "Staff",
};
function Filter({ label, options, value, change }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">All</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export default function Reports({ initialChild }) {
  const { children, current, programmes, year, people } = useApp();
  const [filter, set] = useState({
    report: initialChild ? iepLabel : Object.keys(reports)[0],
    child: initialChild?.id || "",
    grade: "",
    programme: "",
    domain: "",
    from: "",
    to: "",
  });
  const [error, fail] = useState("");
  const { report, child, grade, programme, domain, from, to } = filter,
    type = reports[report];
  const change = (k) => (v) => set({ ...filter, [k]: v });
  const selected =
    type === "IEP"
      ? []
      : children.filter(
          (c) =>
            (!child || c.id === +child) &&
            (!grade || grade === c.grade) &&
            (!programme || c.programmes.includes(programme)),
        );
  const list = selected.flatMap((c) =>
    current
      .filter(
        (e) =>
          e.student === c.id &&
          (!domain ||
            domain === e.domain ||
            current.find((g) => g.uid === e.goal)?.domain === domain) &&
          (!programme || !e.programme || e.programme === programme) &&
          (!from || e.date >= from) &&
          (!to || e.date <= to),
      )
      .map((e) => ({ ...e, child: c.name })),
  );
  const stats = (
    cs,
    records = list.filter((e) => cs.some((c) => c.id === e.student)),
  ) => [
    cs.length,
    ...["Referral", "Assessment", "IEP", "Plan", "Session"].map(
      (k) => records.filter((e) => e.kind === k).length,
    ),
    records.filter((e) => e.kind === "Session" && e.attendance === "Present")
      .length,
    records.filter((e) => e.kind === "IEP" && e.progress === "Achieved").length,
  ];
  const grades = [...new Set(children.map((c) => c.grade))].sort();
  let head = [
      "Group",
      "Children",
      "Referrals",
      "Assessments",
      "IEPs",
      "Plans",
      "Sessions",
      "Attended",
      "Achieved",
    ],
    rows = [];
  if (type === "Summary")
    rows = [
      ["Department", ...stats(selected)],
      ...domains
        .filter((d) => list.some((e) => e.domain === d))
        .map((d) => {
          const records = list.filter(
            (e) =>
              e.domain === d ||
              list.find((g) => g.uid === e.goal)?.domain === d,
          );
          return [
            d,
            ...stats(
              selected.filter((c) => records.some((e) => e.student === c.id)),
              records,
            ),
          ];
        }),
    ];
  else if (type === "Grade")
    rows = grades
      .filter((g) => !grade || g === grade)
      .map((g) => [g, ...stats(selected.filter((c) => c.grade === g))]);
  else if (type === "Programme")
    rows = programmes
      .filter((p) => !programme || p === programme)
      .map((p) => {
        const cs = selected.filter((c) => c.programmes.includes(p));
        return [
          p,
          ...stats(
            cs,
            list.filter(
              (e) =>
                cs.some((c) => e.student === c.id) &&
                (!e.programme || e.programme === p),
            ),
          ),
        ];
      });
  else if (type === "Staff")
    rows = people
      .filter((p) => p.role !== "Family")
      .map((p) => [
        p.name,
        ...stats(
          selected.filter((c) => team.some((k) => Number(c[k]) === p.id)),
          list.filter((e) => e.author === p.id),
        ),
      ]);
  else {
    const records =
      type === "Profile"
        ? selected.map((c) => ({ ...c, child: code(c.id) }))
        : list
            .filter(
              (e) =>
                e.kind === type ||
                e.stage === type ||
                (type === "Parent" &&
                  e.kind === "IEP" &&
                  e.shared === "Yes" &&
                  e.status === "Approved") ||
                (type === "Teacher" &&
                  ((e.kind === "IEP" && e.status === "Approved") ||
                    e.kind === "Accommodation")),
            )
            .map((e) =>
              type === "Parent"
                ? pick(e, "child skill outcome familySummary progress review")
                : type === "Teacher"
                  ? pick(
                      e,
                      "child skill outcome strategy accommodations review progress",
                    )
                  : e,
            );
    const keys = [
      "child",
      ...new Set(
        records
          .flatMap((e) => Object.keys(e))
          .filter(
            (k) =>
              ![
                "child",
                "kind",
                "year",
                "seq",
                "uid",
                "revision",
                "at",
                "student",
                "id",
              ].includes(k),
          ),
      ),
    ];
    head = keys.map(pretty);
    rows = records.map((e) =>
      keys.map((k) => {
        const v = e[k];
        if (!v) return "";
        if (team.includes(k) || k === "author") return staffName(people, v);
        if (["baseline", "template", "goal"].includes(k))
          return title(current.find((t) => t.uid === v) || {}) || "Archived";
        return Array.isArray(v) ? v.join("\n") : String(v);
      }),
    );
  }
  async function download(print) {
    try {
      await api("export", { report, year });
      if (print) {
        window.print();
        return;
      }
      const { default: write } = await import("write-excel-file/browser");
      const data = [
        head.map((value) => ({ value, fontWeight: "bold" })),
        ...rows.map((r) =>
          r.map((value) => ({
            type: typeof value === "number" ? Number : String,
            value,
          })),
        ),
      ];
      await write(data, { columns: head.map(() => ({ width: 25 })) }).toFile(
        "IEMS " + report + " " + year + ".xlsx",
      );
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <>
      <Heading name="Reports">
        {type !== "IEP" && (
          <>
            <button className="outline" onClick={() => download(true)}>
              <Printer size={18} />
              Print / PDF
            </button>
            <button onClick={() => download(false)}>
              <Download size={18} />
              Excel
            </button>
          </>
        )}
      </Heading>
      <section className="panel filters noPrint">
        <label>
          Report
          <select
            value={report}
            onChange={(e) =>
              set({
                ...filter,
                report: e.target.value,
                grade: "",
                programme: "",
                domain: "",
                from: "",
                to: "",
              })
            }
          >
            {Object.keys(reports).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Child
          <select
            value={child}
            onChange={(e) => change("child")(e.target.value)}
          >
            <option value="">
              {type === "IEP" ? "IEP review list" : "All"}
            </option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {type === "IEP" ? c.name + " · " + code(c.id) : c.name}
              </option>
            ))}
          </select>
        </label>
        {type !== "IEP" && (
          <>
            <Filter
              label="Grade"
              options={grades}
              value={grade}
              change={change("grade")}
            />
            <Filter
              label="Programme"
              options={programmes}
              value={programme}
              change={change("programme")}
            />
            <Filter
              label="Domain"
              options={domains}
              value={domain}
              change={change("domain")}
            />
            {["from", "to"].map((k) => (
              <label key={k}>
                {pretty(k)}
                <input
                  type="date"
                  value={filter[k]}
                  onChange={(e) => change(k)(e.target.value)}
                />
              </label>
            ))}
          </>
        )}
      </section>
      {type === "IEP" ? (
        <IEP
          key={child}
          select={change("child")}
          child={children.find((c) => c.id === Number(child))}
        />
      ) : (
        <section className="panel stack report">
          <h2>{report}</h2>
          <p>
            {[school, yearLabel(year), grade, programme, domain, from, to]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="noPrint">
            <Table head={head} rows={rows} />
          </div>
          <div className="printOnly">
            {rows.map((row, i) => (
              <dl key={i}>
                {row.map(
                  (v, j) =>
                    v !== "" && (
                      <div key={j}>
                        <dt>{head[j]}</dt>
                        <dd>{v}</dd>
                      </div>
                    ),
                )}
              </dl>
            ))}
          </div>
          {child && type === "Summary" && <Comparison entries={list} />}
        </section>
      )}
    </>
  );
}
