import React from "react";
import { today, latest, title } from "../shared";
export const Store = React.createContext(null);
export const useApp = () => React.useContext(Store);
export const pretty = (s) =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (x) => x.toUpperCase());
export function fmt(s, long = false) {
  if (!s) return "—";
  const date = new Date(s);
  return isNaN(+date)
    ? s
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: long ? "long" : "short",
        year: "numeric",
        weekday: long ? "long" : undefined,
        timeZone: "Asia/Kolkata",
      });
}
export const initials = (name) =>
  name
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("");
export const staffName = (people, id) =>
  people.find((p) => p.id === Number(id))?.name || "—";
export async function api(action, data = {}) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  if (!res.ok) throw Error("Connection failed. Please retry.");
  const result = await res.json();
  if (result.error) throw Error(result.error);
  if (result.signedOut && action !== "state") {
    location.reload();
    throw Error("Please sign in again.");
  }
  return result;
}
export async function downloadFile(file, year) {
  const { data } = await api("download", { file: file.id, year });
  const a = document.createElement("a");
  a.download = file.filename;
  a.href = "data:application/octet-stream;base64," + data;
  a.click();
}
export function reminders(children, current, proposals = []) {
  const tasks = [];
  for (const c of children) {
    const rows = current.filter((e) => e.student === c.id);
    const add = (task, date, e) => tasks.push({ c, task, date, e });
    const proposal = proposals.find((item) => item.student === c.id);
    if (proposal?.status === "In review") add("IEP proposal in review");
    else if (proposal?.status === "Draft") add("Complete IEP proposal");
    else if (
      !rows.some((e) => e.kind === "Assessment" && e.stage === "Baseline")
    )
      add("Record baseline", c.admissionDate);
    else if (!rows.some((e) => e.kind === "IEP")) add("Prepare IEP");
    for (const e of rows) {
      if (e.kind === "IEP") {
        if (e.status !== "Approved")
          add(
            e.status === "In review"
              ? "Complete IEP review"
              : "Update IEP draft",
            e.review,
            e,
          );
        else if (!["Achieved", "Discontinued"].includes(e.progress)) {
          if (e.review <= today(30)) add("Review goal", e.review, e);
          if (
            !rows.some(
              (s) =>
                s.kind === "Session" &&
                s.goal === e.uid &&
                s.date >= today(-30),
            )
          )
            add("Check recent sessions", e.review, e);
        }
      }
      if (e.kind === "Referral" && e.status !== "Closed")
        add("Review referral", e.due, e);
      if (e.kind === "Screening" && e.status !== "Complete")
        add("Finish checklist", e.date, e);
      if (e.kind === "Meeting" && e.date >= today()) add(e.purpose, e.date, e);
      if (e.kind === "Accommodation" && e.review)
        add("Review classroom support", e.review, e);
      if (e.due && e.kind !== "Referral")
        add(
          {
            Plan: "Record intervention",
            Assessment: "Review assessment",
            Meeting: "Follow up meeting",
          }[e.kind] || "Follow up",
          e.due,
          e,
        );
    }
  }
  return tasks.sort((a, b) => (a.date || "z").localeCompare(b.date || "z"));
}
export function Avatar({ name, index = 0 }) {
  return <span className={"avatar tone" + (index % 4)}>{initials(name)}</span>;
}
export function Empty({ children }) {
  return <p className="empty">{children || "No records yet."}</p>;
}
export function Table({ head, rows, click, empty }) {
  return !rows.length ? (
    <Empty>{empty}</Empty>
  ) : (
    <div className={head.length > 6 ? "scroll wideReport" : "scroll"}>
      <table>
        <thead>
          <tr>
            {head.map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              tabIndex={click ? 0 : undefined}
              onClick={click ? () => click(i) : undefined}
              onKeyDown={(e) => {
                if (click && e.key === "Enter") click(i);
              }}
            >
              {r.map((cell, j) => (
                <td
                  key={j}
                  data-label={head[j]}
                  className={
                    j === r.length - 1 && (!head[j] || head[j] === "Action")
                      ? "rowIcon"
                      : undefined
                  }
                >
                  <div>{cell}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Heading({ name, sub, children }) {
  return (
    <div className="spread heading">
      <div>
        <h1>{name}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row">{children}</div>
    </div>
  );
}
