import React, { useState } from "react";
import {
  Plus,
  Users,
  SquareArrowOutUpRight,
  FileText,
  Calendar,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { today, specialist, year } from "../shared";
import { useApp, Heading, fmt, Avatar, Table, Empty } from "./state";
function Trend({ sessions }) {
  const panel = React.useRef(null);
  const [width, resize] = useState(675);
  React.useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(Math.floor(entry.contentRect.width)),
    );
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);
  const [n, set] = useState(6),
    { year: y } = useApp();
  const end = y === year ? new Date(today()) : new Date(y + 1, 2, 1);
  const data = Array.from({ length: n }, (_, i) => {
    const date = new Date(
      Date.UTC(end.getFullYear(), end.getMonth() - n + 1 + i, 1),
    );
    return {
      label: date.toLocaleDateString("en-GB", {
        month: "short",
        year: n === 12 ? undefined : "numeric",
        timeZone: "UTC",
      }),
      value: sessions.filter((e) =>
        e.date.startsWith(date.toISOString().slice(0, 7)),
      ).length,
    };
  });
  const step = Math.max(
    1,
    Math.ceil(Math.max(...data.map((d) => d.value)) / 5),
  );
  const narrow = width < 540;
  const canvas = narrow ? Math.max(225, width) : 675;
  const start = narrow ? 42 : 80,
    xEnd = canvas - (narrow ? 21 : 60);
  const sparse = n === 12 && width < 490;
  const pts = data.map((d, i) => [
    start + ((xEnd - start) * i) / (n - 1),
    219 - (d.value * 40) / step,
  ]);
  const path = pts.reduce((p, [x, y], i) => {
    if (!i) return "M" + x + " " + y;
    const [px, py] = pts[i - 1],
      mid = (px + x) / 2;
    return p + " C" + mid + " " + py + " " + mid + " " + y + " " + x + " " + y;
  }, "");
  return (
    <section className="panel trend" ref={panel}>
      <div className="spread">
        <h2>Intervention sessions</h2>
        <select
          aria-label="Chart period"
          value={n}
          onChange={(e) => set(+e.target.value)}
        >
          {[3, 6, 12].map((m) => (
            <option key={m} value={m}>
              Last {m} months
            </option>
          ))}
        </select>
      </div>
      <svg
        className={narrow ? "chart narrowChart" : "chart"}
        viewBox={`0 0 ${canvas} 260`}
        role="img"
        aria-label={data
          .map((d) => d.label + " " + d.value + " sessions")
          .join(", ")}
      >
        <defs>
          <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#22c9b4" stopOpacity=".55" />
            <stop offset="1" stopColor="#22c9b4" stopOpacity=".05" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <path
              d={`M${start - 10} ${219 - i * 40} H${canvas - 10}`}
              stroke="#dce4ee"
            />
            <text x={start - 14} y={224 - i * 40} textAnchor="end">
              {i * step}
            </text>
          </g>
        ))}
        {!narrow && (
          <text transform="translate(13 150) rotate(-90)">Sessions</text>
        )}
        <path d={path + " V219 H" + start + " Z"} fill="url(#wash)" />
        <path d={path} fill="none" stroke="#00ab97" strokeWidth="4" />
        {pts.map(([x, y], i) => (
          <g key={x}>
            <circle
              cx={x}
              cy={y}
              r={narrow ? 4.5 : 6}
              stroke="white"
              strokeWidth="2"
              fill="#00a894"
            >
              <title>
                {data[i].label} · {data[i].value} sessions
              </title>
            </circle>
            {(!sparse || i % 2 === 1) && (
              <text x={x} y="245" textAnchor="middle">
                <tspan>{data[i].label.split(" ")[0]}</tspan>
                <tspan className="axisYear">
                  {n === 12 || narrow ? "" : " " + data[i].label.split(" ")[1]}
                </tspan>
              </text>
            )}
          </g>
        ))}
      </svg>
    </section>
  );
}
function Status({ plans }) {
  const n = plans.length,
    active = plans.filter((e) => e.status === "Approved").length,
    review = plans.filter((e) => e.status === "In review").length;
  const percent = (x) => (n ? (100 * x) / n : 0);
  return (
    <section className="panel status">
      <h2>IEP status</h2>
      <div className="donutrow">
        <div
          className="donut"
          style={{
            background: n
              ? "conic-gradient(#00b39d " +
                percent(active) +
                "%, #4655d3 0 " +
                percent(active + review) +
                "%,#ffc638 0)"
              : "#edf2f7",
          }}
        >
          <div>
            <strong>{n}</strong>Total IEPs
          </div>
        </div>
        <div className="legend">
          {[
            ["Active", active],
            ["In review", review],
            [
              plans.some((e) => e.status === "Returned") ? "Other" : "Draft",
              n - active - review,
            ],
          ].map(([label, count], i) => (
            <div key={label}>
              <i style={{ background: ["#00b39d", "#4655d3", "#ffc638"][i] }} />
              {label}
              <span>
                {count} ({Math.round(percent(count))}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Attention({ all = false }) {
  const { tasks, go, detail } = useApp();
  const rows = all
    ? tasks
    : tasks
        .filter((row, i) => tasks.findIndex((x) => x.c.id === row.c.id) === i)
        .slice(0, 3);
  return (
    <section className="panel stack">
      <div className="spread">
        <h2>{all ? "Reminders" : "Needs attention"}</h2>
        {!all && (
          <button className="link" onClick={() => go("Reminders")}>
            View all <ArrowRight size={18} />
          </button>
        )}
      </div>
      <Table
        head={["Child", "Grade", "Task", "Due date", "Action"]}
        rows={rows.map(({ c, task, date }, i) => [
          <b>
            <Avatar name={c.name} index={i} />
            {c.name}
          </b>,
          c.grade,
          task,
          date ? (
            <span className={"tag " + (date < today() ? "late" : "soon")}>
              {fmt(date)}
            </span>
          ) : (
            "Unscheduled"
          ),
          <ChevronRight size={21} />,
        ])}
        click={(i) =>
          rows[i].e ? detail(rows[i].e) : go("Children", rows[i].c.id)
        }
        empty="No pending reminders."
      />
    </section>
  );
}
export default function Dashboard() {
  const { me, children, current, edit, writable, go } = useApp();
  const plans = current.filter((e) => e.kind === "IEP"),
    sessions = current.filter(
      (e) => e.kind === "Session" && e.attendance === "Present",
    );
  const counts = [
    [Users, children.length, "Children supported", "Children"],
    [
      SquareArrowOutUpRight,
      current.filter((e) => e.kind === "Referral" && e.status !== "Closed")
        .length,
      "Open referrals",
      "Referrals",
    ],
    [
      FileText,
      plans.filter((e) => e.status === "Approved").length,
      "Active IEPs",
      "IEPs",
    ],
    [Calendar, sessions.length, "Sessions delivered", "Interventions"],
  ];
  return (
    <>
      <Heading
        name={
          ["Administrator", "Department Head", "School Head"].includes(me.role)
            ? "Department overview"
            : "My overview"
        }
        sub={fmt(today(), true)}
      >
        {specialist(me) && writable && (
          <button onClick={() => edit("Profile")}>
            <Plus /> Register child
          </button>
        )}
      </Heading>
      <div className="panel stats">
        {counts.map(([Icon, count, name, page], i) => (
          <button key={name} onClick={() => go(page)}>
            <span className={"tile tone" + i}>
              <Icon />
            </span>
            <span>
              <strong>{count}</strong>
              {name}
            </span>
          </button>
        ))}
      </div>
      <div className="charts">
        <Trend sessions={sessions} />
        <Status plans={plans} />
      </div>
      <Attention />
    </>
  );
}
