import React, { useState, useEffect, useRef, useId } from "react";
import {
  ArrowLeft,
  BookOpen,
  Blocks,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Flag,
  GraduationCap,
  HandHeart,
  LockKeyhole,
  MessageCircle,
  NotebookPen,
  PencilLine,
  Plus,
  Printer,
  Quote,
  Sparkles,
  Target,
  Users,
  Volume1,
  X,
} from "lucide-react";
import {
  clinicalAccess,
  code,
  specialist,
  team,
  allowed,
  today,
  year,
} from "../shared";
import { ageAt } from "./iep-model";
import { overviewFor, join } from "./overview-model";
import { api, useApp, staffName, fmt, initials, pretty } from "./state";
import "./child-overview.css";

const missing = "Not recorded";
const dateLabel = (d) => (d ? fmt(d).split(" ").slice(0, 2).join(" ") : "");
function Tile({ icon: Icon, tone = "teal" }) {
  return (
    <span className="tile" style={{ "--tone": "var(--" + tone + ")" }}>
      <Icon aria-hidden="true" />
    </span>
  );
}
function Fact({ icon, tone, title, children }) {
  return (
    <div className="bioitem">
      <Tile icon={icon} tone={tone} />
      <div>
        <h3>{title}</h3>
        <p>{children || missing}</p>
      </div>
    </div>
  );
}
function Heading({ title, children }) {
  return (
    <div className="spread">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
function Action({ icon: Icon, children, primary = false, ...props }) {
  return (
    <button
      type="button"
      className={primary ? "primary" : "outline"}
      {...props}
    >
      <Icon size={17} />
      {children}
    </button>
  );
}
function useClinical(c, permitted, hidden) {
  const [record, setRecord] = useState(null);
  useEffect(() => {
    let active = true;
    setRecord(null);
    if (permitted && !hidden)
      api("clinical", { id: c.id, year: c.year })
        .then((result) => {
          if (active)
            setRecord(
              result.revision === c.revision
                ? result
                : { error: "Profile changed. Refresh the page." },
            );
        })
        .catch((err) => {
          if (active) setRecord({ error: err.message });
        });
    return () => {
      active = false;
    };
  }, [c.id, c.year, c.revision, permitted, hidden]);
  return permitted && !hidden ? record : null;
}
function Clinical({ record, hidden, toggle }) {
  const fields = record?.fields;
  return (
    <section
      className={"private-panel noPrint" + (hidden ? " collapsed" : "")}
      aria-label="Restricted clinical information"
    >
      <div className="private-heading">
        <h2>
          <LockKeyhole size={19} />
          Clinical profile
        </h2>
        {!hidden && (
          <span className="doc">
            Restricted ·{" "}
            {fields?.assessmentDate
              ? "Assessment dated " + fmt(fields.assessmentDate)
              : "Assessment date not recorded"}
          </span>
        )}
        <button className="mask" onClick={toggle} aria-expanded={!hidden}>
          {hidden ? <Eye size={17} /> : <EyeOff size={17} />}
          {hidden ? "Show" : "Hide"}
        </button>
      </div>
      {!hidden &&
        (fields ? (
          <dl>
            <div>
              <dt>Diagnosis</dt>
              <dd>{fields.diagnosis || missing}</dd>
            </div>
            <div>
              <dt>Disability classification</dt>
              <dd>{fields.disabilityClassification || missing}</dd>
            </div>
            <div>
              <dt>Severity</dt>
              <dd>
                {fields.severity || missing}{" "}
                {fields.severityScope && <span>{fields.severityScope}</span>}
              </dd>
            </div>
            <div className="difficulty">
              <dt>Associated difficulties</dt>
              <dd>{fields.associatedDifficulties || missing}</dd>
            </div>
          </dl>
        ) : (
          <p role="status">
            {record?.error || "Loading restricted information…"}
          </p>
        ))}
    </section>
  );
}
function Team({ c, model, onClose }) {
  const { people } = useApp();
  return (
    <section className="box pad teamblock">
      <Heading title="Team & plan">
        <button className="link" onClick={onClose}>
          <X size={17} />
          Close
        </button>
      </Heading>
      <div className="teamstrip space">
        <div className="col">
          {team
            .filter((k) => c[k])
            .map((k) => (
              <Fact
                key={k}
                icon={Users}
                title={
                  {
                    teacher: "Class teacher",
                    resource: "Resource teacher",
                    educator: "Special educator",
                  }[k] || pretty(k)
                }
              >
                {staffName(people, c[k])}
              </Fact>
            ))}
          <Fact icon={Users} tone="lilac" title="Parent or guardian">
            {c.guardian}
          </Fact>
        </div>
        <div className="col">
          <Fact
            icon={CalendarDays}
            tone="amber"
            title={model.plan?.cadence || "Review meeting"}
          >
            {model.meeting
              ? join(
                  fmt(model.meeting.date),
                  model.meeting.purpose,
                  model.meeting.location,
                )
              : "No upcoming IEP meeting recorded"}
          </Fact>
          {model.plan && (
            <Fact icon={CalendarRange} title="Long-term plan">
              {fmt(model.plan.longStart)} – {fmt(model.plan.longEnd)}
            </Fact>
          )}
          {model.plans.map((p) => (
            <Fact
              key={p.uid}
              icon={GraduationCap}
              tone="blue"
              title={p.programme}
            >
              {join(p.frequency, p.duration && p.duration + " min", p.schedule)}
            </Fact>
          ))}
          {model.goals.map((o) => (
            <Fact key={o.uid} icon={Target} title={o.skill}>
              {join(
                o.longTerm || o.outcome,
                o.frequency,
                o.duration && o.duration + " min",
              )}
            </Fact>
          ))}
        </div>
      </div>
    </section>
  );
}
function Summary({ c, model }) {
  const { note, focus, family, meeting, review } = model;
  const context =
    note?.date >= today(-6) && note.date <= today()
      ? "This week"
      : "Latest updates";
  const pending = meeting?.date || review;
  return (
    <div className="summarygrid">
      <section className="box pad profileblock">
        <h2>How {c.name.split(" ")[0]} learns</h2>
        {c.childVoice && (
          <div className="quote">
            <Quote size={19} />
            <div>
              <strong>In {c.name.split(" ")[0]}’s words</strong>“{c.childVoice}”
            </div>
          </div>
        )}
        <Fact icon={Sparkles} title="Strengths & interests">
          {join(c.strengths, c.interests, c.competence)}
        </Fact>
        <Fact icon={MessageCircle} tone="blue" title="Communication">
          {c.communication}
        </Fact>
        <Fact icon={NotebookPen} tone="lilac" title="Learning needs">
          {join(c.learningNeeds, c.learning) || c.reason}
        </Fact>
        <Fact icon={Volume1} tone="amber" title="Participation & regulation">
          {join(c.regulation, c.independence)}
        </Fact>
      </section>
      <section className="box pad week">
        <Heading title={context}>
          {context === "This week" && (
            <span className="minor">
              {dateLabel(today(-6))} – {dateLabel(today())}
            </span>
          )}
        </Heading>
        <div className="whatnext">
          <h3>
            <Compass size={17} />
            Focus for the next session
          </h3>
          <p>{focus || "No next activity recorded."}</p>
        </div>
        <div>
          <div className="spread">
            <h3>{note?.setting || "Staff"} observation</h3>
            <span className="itemdate">{dateLabel(note?.date)}</span>
          </div>
          <p>
            {note?.observations ||
              note?.performance ||
              c.teacherNotes ||
              missing}
          </p>
        </div>
        <div className="line" />
        <div>
          <div className="spread">
            <h3>Family priority</h3>
          </div>
          <p>{c.familyPriority || c.concerns || family?.concerns || missing}</p>
          {family?.observations && (
            <p>
              Family feedback · {dateLabel(family.date)} — {family.observations}
            </p>
          )}
        </div>
        <div className="line" />
        <div>
          <div className="spread">
            <h3>For the team review</h3>
            <span className="itemdate">{dateLabel(pending)}</span>
          </div>
          <p>
            {c.reviewFocus ||
              meeting?.purpose ||
              model.goals.find((o) => o.review === review)?.skill ||
              missing}
          </p>
        </div>
      </section>
    </div>
  );
}
function goalStyle(o) {
  if (o.domain === "Numeracy") return [Blocks, "amber"];
  if (o.domain === "Functional communication" || o.domain.includes("language"))
    return [MessageCircle, "blue"];
  if (["Spelling", "Written expression"].includes(o.area))
    return [PencilLine, "lilac"];
  return [o.domain === "Literacy" ? BookOpen : Target, "teal"];
}
function Trend({ goal, mini = false }) {
  const { points, target, scale } = goal.evidence;
  const data = points.slice(-6),
    gradient = useId();
  if (!data.length) return null;
  const h = mini ? 26 : 124,
    w = mini ? 66 : 320,
    left = mini ? 3 : 20,
    right = w - left,
    base = h - (mini ? 2 : 18);
  const x = (i) =>
    data.length === 1 ? w / 2 : left + ((right - left) * i) / (data.length - 1);
  const y = (v) => base - ((base - (mini ? 3 : 10)) * v) / scale;
  const coords = data.map(({ value }, i) => x(i) + "," + y(value)).join(" ");
  return (
    <svg
      viewBox={"0 0 " + w + " " + h}
      className={mini ? "trend" : "chart"}
      style={{
        color: mini ? "var(--" + goalStyle(goal)[1] + ")" : "var(--teal)",
      }}
      role="img"
      aria-label={data
        .map((p) => fmt(p.date) + " " + p.value + " of " + scale)
        .join(", ")}
    >
      {!mini && (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".18" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {Array.from({ length: Math.min(5, scale) + 1 }, (_, i) =>
            Math.round((i * scale) / Math.min(5, scale)),
          ).map((n) => (
            <g key={n}>
              <path
                stroke="var(--edge)"
                d={"M" + left + " " + y(n) + "H" + right}
              />
              <text x="0" y={y(n) + 3}>
                {n}
              </text>
            </g>
          ))}
          <polygon
            fill={"url(#" + gradient + ")"}
            points={coords + " " + right + "," + base + " " + left + "," + base}
          />
        </>
      )}
      {target && (
        <path
          d={"M" + left + " " + y(target) + "H" + right}
          stroke="var(--amber)"
          strokeDasharray="4 3"
        />
      )}
      <polyline
        fill="none"
        points={coords}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {data.map((p, i) => (
        <g key={i}>
          {(!mini || i === data.length - 1) && (
            <circle
              cx={x(i)}
              cy={y(p.value)}
              r={mini ? 2.7 : 3.6}
              fill="currentColor"
            />
          )}
          {!mini && (
            <text textAnchor="middle" x={x(i)} y={h - 2}>
              {dateLabel(p.date)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
function GoalList({ items, choose, pick, close, active }) {
  const compact = !!active;
  return (
    <section className={"box pad " + (compact ? "goallist" : "goalstrip")}>
      <Heading
        title={
          pick
            ? "Choose a goal for this session"
            : compact
              ? "Active goals"
              : "Goal progress"
        }
      >
        {pick ? (
          <button className="link" onClick={close}>
            <X size={16} />
            Cancel
          </button>
        ) : (
          <span className="minor">
            {items.length} approved · {compact ? "Latest" : "Last six checks"}
          </span>
        )}
      </Heading>
      {!items.length && (
        <p className="caption">
          No approved goals available for this year. Review the IEP goals below.
        </p>
      )}
      <div className={compact ? "list space" : "progresslist"}>
        {items.map((o) => {
          const [Icon, tone] = goalStyle(o),
            ev = o.evidence;
          return (
            <button
              key={o.uid}
              className={compact ? "item goalbtn" : "progressrow"}
              onClick={() => choose(o.uid)}
              aria-pressed={compact ? o.uid === active : undefined}
            >
              <Tile icon={Icon} tone={tone} />
              <span className={compact ? "fill" : "title"}>
                <b>{o.skill}</b>
                <span className="minor">
                  {pick || compact ? o.support || o.domain : ev.summary}
                </span>
              </span>
              <span className="stat">
                {pick ? (
                  <Plus size={17} />
                ) : (
                  <>
                    {!compact && <Trend goal={o} mini />}
                    {ev.result || (ev.latest || ev.baseline ? "Notes" : "—")}
                  </>
                )}
              </span>
              {!compact && <ChevronRight size={16} className="arrow" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
function GoalDetail({ goal: o }) {
  const { detail } = useApp();
  const [Icon, tone] = goalStyle(o);
  const { target, scale, streak, result, baseline, assessments, latest } =
    o.evidence;
  return (
    <section className="box pad focus">
      <div className="spread">
        <div className="left">
          <Tile icon={Icon} tone={tone} />
          <span className="eyebrow">
            {o.area && !["Other area", "Use assessment domain"].includes(o.area)
              ? o.area
              : o.customArea || o.domain}
          </span>
        </div>
        <button className="link" onClick={() => detail(o)}>
          Goal record <ChevronRight size={16} />
        </button>
      </div>
      <h2 className="topic">{o.skill}</h2>
      <p>{o.shortTerm || o.outcome}</p>
      {result ? (
        <div className="space">
          <div className="spread">
            <div className="numbers">
              <span className="big">{result}</span>
              <span className="quiet">latest check</span>
            </div>
            {target && (
              <span className="pill">
                {streak}
                {o.targetChecks ? " of " + o.targetChecks : ""} consecutive
                checks
              </span>
            )}
          </div>
          <Trend goal={o} />
          <div className="spread minor">
            <span>Baseline · {baseline || o.present || missing}</span>
            {target && (
              <span>
                Target · {target}/{scale}
              </span>
            )}
          </div>
          {target && o.targetChecks && streak >= Number(o.targetChecks) && (
            <p className="alert space">Target reached for review by the team</p>
          )}
        </div>
      ) : (
        <div className="space">
          <h3>Observations in context</h3>
          {[...assessments, ...o.evidence.sessions]
            .sort((a, b) => b.date.localeCompare(a.date) || b.seq - a.seq)
            .slice(0, 4)
            .map((r) => (
              <div key={r.uid} className="timeline">
                <Tile icon={NotebookPen} tone={tone} />
                <div>
                  <h3>{join(fmt(r.date), r.setting || r.stage)}</h3>
                  <p className="quiet">
                    {join(r.performance || r.observations, r.score, r.support)}
                  </p>
                </div>
              </div>
            ))}
        </div>
      )}
      <div className="callout space">
        <h3>Next session</h3>
        <p>{latest?.next || o.strategy || o.accommodations || missing}</p>
      </div>
      <details className="practice">
        <summary>Strengths, supports & long-term aim</summary>
        <div className="col">
          <Fact icon={Sparkles} title="Strengths">
            {o.strengths}
          </Fact>
          <Fact icon={HandHeart} title="What helps" tone="blue">
            {join(o.support, o.accommodations, o.resources)}
          </Fact>
          <Fact icon={Flag} title="Long-term aim" tone="lilac">
            {o.longTerm}
          </Fact>
        </div>
      </details>
    </section>
  );
}
function Evidence({ goal }) {
  const sessions = goal.evidence.sessions;
  const note = sessions.at(-1);
  return (
    <section className="box pad evidence">
      <h2>Latest observation</h2>
      {note ? (
        <div className="timeline">
          <Tile icon={NotebookPen} tone="blue" />
          <div>
            <h3>{join(fmt(note.date), note.setting)}</h3>
            <p className="minor">{note.support}</p>
            <p className="space">
              {note.observations || note.performance || note.activity}
            </p>
          </div>
        </div>
      ) : (
        <p className="caption">No attended session recorded.</p>
      )}
      {sessions.length > 1 && (
        <details>
          <summary>Previous observations</summary>
          {sessions
            .slice(0, -1)
            .reverse()
            .map((r) => (
              <p key={r.uid}>
                {fmt(r.date)} · {r.observations || r.performance || r.activity}
              </p>
            ))}
        </details>
      )}
    </section>
  );
}
function QuickSession({ goal: o, c, existing, done }) {
  const { save } = useApp();
  const [setting, setSetting] = useState(existing?.setting || "Classroom"),
    [score, select] = useState(existing?.successes ?? ""),
    [note, noteChange] = useState(existing?.observations || ""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const attempts = Number(o.attempts);
  const submit = async (ev) => {
    ev.preventDefault();
    if ((attempts && score === "") || !note.trim()) {
      fail("Complete the observation and any required score.");
      return;
    }
    wait(true);
    fail("");
    try {
      const data = {
        quick: "Yes",
        goal: o.uid,
        date: today(),
        programme: o.programme || c.programmes[0],
        activity: o.skill,
        mode: "Individual",
        attendance: "Present",
        support: o.support || "",
        setting,
        observations: note.trim(),
        ...(o.evaluationMethod ? { evaluationMethod: o.evaluationMethod } : {}),
        ...(attempts ? { attempts: o.attempts, successes: score } : {}),
      };
      await save({
        action: "save",
        id: c.id,
        kind: "Session",
        uid: existing?.uid,
        seq: existing?.seq,
        data,
      });
      done();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  };
  return (
    <form onSubmit={submit} className="focus box pad col">
      <Heading title={existing ? "Edit session" : "Log session"}>
        <span className="pill">{fmt(today())}</span>
      </Heading>
      <div>
        <h3>{o.skill}</h3>
        <p className="quiet">{o.shortTerm || o.outcome}</p>
      </div>
      <div className="fields">
        <label>
          Setting
          <select value={setting} onChange={(e) => setSetting(e.target.value)}>
            {[
              "Classroom",
              "Resource room",
              "Playground",
              "Structured session",
              "Natural environment",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div>
          <h3>Planned support</h3>
          <p>{o.support || o.accommodations || missing}</p>
        </div>
      </div>
      {!!attempts &&
        (attempts <= 10 ? (
          <div className="col small">
            <h3>Successful attempts out of {attempts}</h3>
            <div className="choices">
              {Array.from({ length: attempts + 1 }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={score === String(i)}
                  onClick={() => select(String(i))}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <label>
            Successful attempts out of {attempts}
            <input
              type="number"
              required
              min={0}
              max={attempts}
              value={score}
              onChange={(e) => select(e.target.value)}
            />
          </label>
        ))}
      <label>
        What did you observe?
        <textarea
          required
          rows="3"
          maxLength={6000}
          value={note}
          onChange={(e) => noteChange(e.target.value)}
          placeholder="Describe the activity, response and any prompts used."
        />
      </label>
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}
      <div className="savebar">
        <span className="minor">Individual · Present</span>
        <button disabled={busy} className="primary">
          <Check size={16} />
          Save observation
        </button>
      </div>
    </form>
  );
}
export default function ChildOverview({ child: c, onProposal }) {
  const { me, current, people, writable, edit, go, proposals } = useApp();
  const stage = proposals.find((item) => item.student === c.id)?.status;
  const [panel, open] = useState(""),
    [id, choose] = useState(""),
    [logging, log] = useState(false),
    [masked, hide] = useState(false);
  const bar = useRef(null);
  const permitted = clinicalAccess(me, c);
  const record = useClinical(c, permitted, masked || !!id);
  const model = overviewFor(c, current);
  const goal = model.goals.find((g) => g.uid === id);
  const canLog = writable && allowed(me, "Session") && model.goals.length > 0;
  const latest = goal?.evidence.latest;
  const existing =
    latest?.quick === "Yes" &&
    latest.date === today() &&
    latest.author === me.id
      ? latest
      : null;
  const toggle = (p) => open(panel === p ? "" : p);
  function select(uid) {
    choose(uid);
    log(panel === "pick");
    open("");
    bar.current?.scrollIntoView({ block: "start" });
  }
  const back = () => {
    choose("");
    log(false);
    open("");
    bar.current?.scrollIntoView({ block: "start" });
  };
  const review = model.meeting?.date || model.review;
  const age = ageAt(
    c.dob,
    today() > c.year + 1 + "-03-31" ? c.year + 1 + "-03-31" : today(),
  )
    .replace(" y ", " years ")
    .replace(" m", " months");
  return (
    <div className="childFrame" ref={bar}>
      <div id="childOverview">
        <div className="hero">
          {goal && (
            <div className="return">
              <button className="link" onClick={back}>
                <ArrowLeft size={17} />
                Back to {c.name.split(" ")[0]}’s summary
              </button>
            </div>
          )}
          <div className="student spread">
            <div className="left bio">
              <div className="avatar">
                {c.demoAvatar === "Maya" && c.photoConsent === "Yes" ? (
                  <img src="/maya.svg" alt="" />
                ) : (
                  initials(c.name)
                )}
              </div>
              <div>
                <div className="row meta">
                  <h1>{c.name}</h1>
                  <span className="smallid">{code(c.id)}</span>
                </div>
                <p className="quiet">
                  {join(age, c.grade + (c.section || ""), c.language)}
                </p>
              </div>
            </div>
            <div className="actions row">
              {!goal && (
                <Action icon={Users} onClick={() => toggle("team")}>
                  Team & plan
                </Action>
              )}
              {!goal && permitted && (writable || stage) && (
                <Action icon={NotebookPen} onClick={onProposal}>
                  IEP proposal
                  {["Draft", "In review"].includes(stage) && " · " + stage}
                </Action>
              )}
              {canLog &&
                (logging ? (
                  <Action icon={X} onClick={() => log(false)}>
                    Cancel
                  </Action>
                ) : (
                  <Action
                    primary
                    icon={Plus}
                    onClick={() => (goal ? log(true) : toggle("pick"))}
                  >
                    {existing ? "Edit session" : "Log session"}
                  </Action>
                ))}
            </div>
          </div>
          {!goal && (
            <div className="subhead">
              <span>
                <GraduationCap size={17} />
                {c.programmes.join(", ")}
              </span>
              {model.plan && (
                <span>
                  <CalendarRange size={16} />
                  {dateLabel(model.plan.shortStart)} –{" "}
                  {fmt(model.plan.shortEnd)}
                </span>
              )}
              <span className="meet">
                <CalendarDays size={16} />
                {model.meeting ? "Team review" : "Goal review"} ·{" "}
                {review ? fmt(review) : "Not scheduled"}
              </span>
            </div>
          )}
        </div>
        {goal ? (
          <div className="body">
            <div className="mobilegoals">
              <label>
                Active goal
                <select value={id} onChange={(e) => select(e.target.value)}>
                  {model.goals.map((o) => (
                    <option value={o.uid} key={o.uid}>
                      {join(o.skill, o.evidence.result)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="workgrid">
              {logging ? (
                <QuickSession
                  key={id}
                  c={c}
                  goal={goal}
                  existing={existing}
                  done={() => log(false)}
                />
              ) : (
                <GoalDetail goal={goal} />
              )}
              <GoalList active={id} items={model.goals} choose={select} />
              <Evidence goal={goal} />
            </div>
          </div>
        ) : (
          <div className="body home whole">
            {permitted && (
              <Clinical
                record={record}
                hidden={masked}
                toggle={() => hide(!masked)}
              />
            )}
            {panel === "team" && (
              <Team c={c} model={model} onClose={() => open("")} />
            )}
            {panel === "pick" && (
              <GoalList
                pick
                items={model.goals}
                choose={select}
                close={() => open("")}
              />
            )}
            <Summary c={c} model={model} />
            {panel !== "pick" && (
              <GoalList items={model.goals} choose={select} />
            )}
            <div className="row noPrint">
              {specialist(me) && writable && (
                <>
                  <button
                    className="outline"
                    disabled={permitted && !masked && !record}
                    onClick={() =>
                      edit(
                        "Profile",
                        c,
                        c,
                        record?.fields
                          ? { ...record.fields, clinicalLoaded: true }
                          : undefined,
                      )
                    }
                  >
                    Edit profile
                  </button>
                  {c.year === year && (
                    <button
                      className="outline"
                      onClick={() => edit("Promote", c, c)}
                    >
                      Promote
                    </button>
                  )}
                </>
              )}
              <button className="outline" onClick={() => go("Reports", c.id)}>
                Full IEP
              </button>
              <Action icon={Printer} onClick={() => window.print()}>
                Print / PDF
              </Action>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
