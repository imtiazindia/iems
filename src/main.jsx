import React, { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  School,
  House,
  Users,
  FolderOutput,
  SquareCheck,
  ChartNoAxesColumn,
  FileText,
  Layers,
  CalendarDays,
  ChartPie,
  Settings,
  ShieldCheck,
  LogOut,
  Bell,
  Menu,
  MessagesSquare,
  ChevronRight,
  Target,
  MessageCircleMore,
  Plus,
  UserRound,
  Calendar,
  ArrowRight,
  X,
} from "lucide-react";
import {
  school,
  latest,
  year,
  yearLabel,
  lead,
  classroom,
  list,
  programmes,
} from "../shared";
import { Store, api, reminders, Avatar, fmt, Empty, useApp } from "./state";
import { Editor } from "./forms";
import {
  Detail,
  modules,
  Records,
  Profile,
  Directory,
  Audit,
  Administration,
} from "./records";
import Dashboard, { Attention } from "./dashboard";
import "@fontsource-variable/inter";
import "./style.css";
const Reports = lazy(() => import("./reports"));
const icons = {
  Overview: House,
  Children: Users,
  Referrals: FolderOutput,
  Checklists: SquareCheck,
  Assessments: ChartNoAxesColumn,
  IEPs: FileText,
  Interventions: Layers,
  Meetings: CalendarDays,
  Reports: ChartPie,
  Feedback: MessagesSquare,
  Administration: Settings,
  "Audit log": ShieldCheck,
};
const invite = location.hash.slice(1);
if (invite) {
  sessionStorage.setItem("pilot", invite);
  history.replaceState(null, "", location.pathname);
}
function Brand() {
  return (
    <div className="brand">
      <img src="/icon.png" alt="" />
      IEMS
    </div>
  );
}
function Login({ refresh, error }) {
  const [pin, set] = useState(""),
    [message, fail] = useState(error),
    [loading, wait] = useState(false);
  const input = React.useRef(null);
  const verifying = React.useRef(false);

  async function enter(value) {
    if (verifying.current) return;
    const digits = value.replace(/\D/g, "").slice(0, 4);
    set(digits);
    fail("");
    if (digits.length !== 4) return;
    verifying.current = true;
    wait(true);
    try {
      await api("login", {
        pin: digits,
        invite: sessionStorage.getItem("pilot"),
      });
      await refresh(year, true, true);
    } catch (e) {
      fail(
        e.message === "Incorrect or inactive PIN."
          ? "Incorrect PIN. Please try again."
          : e.message,
      );
      input.current?.focus();
    } finally {
      set("");
      wait(false);
      verifying.current = false;
    }
  }
  return (
    <main className="login">
      <form className="panel stack" onSubmit={(e) => e.preventDefault()}>
        <Brand />
        <div>
          <h1>Welcome to IEMS</h1>
          <p>{school}</p>
        </div>
        <div className="pinEntry">
          <label htmlFor="pin">Enter your PIN</label>
          <div className="pinBoxes">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                aria-hidden="true"
                className={pin.length === i ? "nextDigit" : ""}
              >
                {i < pin.length ? "●" : ""}
              </span>
            ))}
            <input
              id="pin"
              ref={input}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              aria-describedby="pinHint"
              aria-invalid={!!message}
              aria-busy={loading}
              onPaste={(e) => {
                e.preventDefault();
                const value = e.clipboardData.getData("text/plain").trim();
                if (/^\d{4}$/.test(value)) enter(value);
                else if (!verifying.current) fail("Paste exactly four digits.");
              }}
              value={pin}
              onChange={(e) => enter(e.target.value)}
            />
          </div>
          <p
            id="pinHint"
            role="status"
            className={message ? "pinError" : loading ? "checking" : ""}
          >
            {loading
              ? "Checking PIN…"
              : message || "You’ll sign in after the fourth digit."}
          </p>
        </div>
        <small>School pilot · Use fictional records only</small>
      </form>
    </main>
  );
}
function Family({ logout }) {
  const { me, children, current, edit, detail } = useApp(),
    c = children[0];
  function group(k, heading, Icon, tone) {
    const items = current.filter((e) => e.kind === k).reverse();
    return (
      <section className="panel stack">
        <h2>{heading}</h2>
        {!items.length && (
          <Empty>
            {k === "IEP"
              ? "No approved goals shared yet."
              : k === "Meeting"
                ? "No meetings shared yet."
                : "No feedback shared yet."}
          </Empty>
        )}
        {items.map((e) => (
          <button className="familyItem" key={e.uid} onClick={() => detail(e)}>
            <span className={"tile tone" + tone}>
              <Icon />
            </span>
            <span>
              <b>
                {k === "IEP"
                  ? e.skill
                  : k === "Meeting"
                    ? fmt(e.date)
                    : k === "Referral"
                      ? e.reason
                      : "Shared feedback"}
              </b>
              <small>
                {k === "IEP" ? (
                  <>
                    <span className="tag">{e.progress}</span> Review ·{" "}
                    {fmt(e.review)}
                  </>
                ) : k === "Meeting" ? (
                  e.purpose
                ) : k === "Referral" ? (
                  e.status
                ) : (
                  fmt(e.date)
                )}
              </small>
            </span>
            <ChevronRight size={20} />
          </button>
        ))}
      </section>
    );
  }
  return (
    <>
      <header>
        <Brand />
        <button className="plain" aria-label="Sign out" onClick={logout}>
          <LogOut />
        </button>
      </header>
      <main className="family stack">
        <h1>Family space</h1>
        {c ? (
          <>
            <div className="panel childName row">
              <span className="avatar tone0">
                <UserRound />
              </span>
              <b>{c.name}</b> · {c.grade}
            </div>
            {group("IEP", "Approved goals", Target, 2)}
            {group("Meeting", "Meetings", Calendar, 3)}
            <button onClick={() => edit("Feedback", c)}>
              <Plus />
              Share feedback
            </button>
            {group("Feedback", "Feedback history", MessageCircleMore, 0)}
            <button className="link" onClick={() => edit("Referral", c)}>
              Request a referral <ArrowRight size={17} />
            </button>
            {current.some((e) => e.kind === "Referral") &&
              group("Referral", "My referrals", FileText, 1)}
          </>
        ) : (
          <Empty>No profile is linked for this year.</Empty>
        )}
        <footer>
          <School size={21} /> {school}
        </footer>
      </main>
    </>
  );
}
function Staff({ logout, refresh, page, childId }) {
  const { me, year: y, years, children, go, tasks } = useApp();
  const [open, toggle] = useState(false);
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 961px)");
    const dismiss = () => toggle(false);
    const escape = (e) => {
      if (e.key === "Escape") dismiss();
    };
    wide.addEventListener("change", dismiss);
    window.addEventListener("keydown", escape);
    return () => {
      wide.removeEventListener("change", dismiss);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  const child = children.find((c) => c.id === childId);
  const nav = Object.keys(icons).filter((k) => {
    if (k === "Administration") return me.role === "Administrator";
    if (k === "Audit log") return lead(me);
    if (classroom(me))
      return [
        "Children",
        "Referrals",
        "IEPs",
        "Interventions",
        "Meetings",
        "Feedback",
      ].includes(k);
    return true;
  });
  return (
    <div className="shell">
      {open && (
        <button
          aria-label="Close menu"
          className="shade"
          onClick={() => toggle(false)}
        />
      )}
      <aside id="navigation" className={open ? "open" : ""}>
        <div className="railBrand">
          <Brand />
          {open && (
            <button
              aria-label="Dismiss navigation"
              className="plain"
              onClick={() => toggle(false)}
            >
              <X />
            </button>
          )}
        </div>
        <nav>
          {nav.map((k) => {
            const Icon = icons[k];
            return (
              <React.Fragment key={k}>
                {k === "Administration" && <hr />}
                <button
                  className={page === k ? "selected" : ""}
                  onClick={() => {
                    go(k);
                    toggle(false);
                  }}
                >
                  <Icon />
                  {k}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <div className="user">
          <Avatar name={me.name} index={3} />
          <div>
            <b>{me.name}</b>
            <small>{me.role}</small>
          </div>
          <button
            className="plain"
            aria-label="Sign out"
            title="Sign out"
            onClick={logout}
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>
      <div className="canvas" inert={open}>
        <header>
          <div className="row school">
            <button
              className="plain menu"
              aria-label="Menu"
              aria-expanded={open}
              aria-controls="navigation"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <School />
            <span>{school}</span>
          </div>
          <div className="row">
            <label className="year">
              <CalendarDays size={20} />
              <span>Academic year</span>
              <select
                aria-label="Academic year"
                value={y}
                onChange={(ev) => refresh(+ev.target.value)}
              >
                {years.map((y) => (
                  <option value={y} key={y}>
                    {yearLabel(y)}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="plain"
              title="Reminders"
              aria-label="Reminders"
              onClick={() => go("Reminders")}
            >
              <Bell />
            </button>
          </div>
        </header>
        <main className="work" key={page + "-" + y + "-" + childId}>
          {y < year && <p>Archived academic year · Read only</p>}
          {page === "Overview" ? (
            <Dashboard />
          ) : page === "Children" ? (
            child ? (
              <Profile child={child} />
            ) : (
              <Directory />
            )
          ) : page === "Reports" ? (
            <Suspense fallback={<p>Loading reports…</p>}>
              <Reports initialChild={child} />
            </Suspense>
          ) : page === "Administration" ? (
            <Administration />
          ) : page === "Audit log" ? (
            <Audit />
          ) : page === "Reminders" ? (
            <Attention all />
          ) : modules[page] ? (
            <Records page={page} />
          ) : null}
        </main>
      </div>
    </div>
  );
}
function App() {
  const [data, set] = useState(null),
    [route, move] = useState({}),
    [modal, show] = useState(null),
    [message, toast] = useState("");
  function go(page, childId) {
    move({ page, childId });
    show(null);
    window.scrollTo(0, 0);
  }
  async function refresh(y, reset = true, propagate = false) {
    try {
      const next = await api("state", { year: y });
      set(next);
      if (reset || next.signedOut)
        go(classroom(next.me || {}) ? "Children" : "Overview");
    } catch (e) {
      if (propagate) throw e;
      if (!data) set({ signedOut: true, error: e.message });
      else toast(e.message);
    }
  }
  useEffect(() => {
    refresh(year);
  }, []);
  useEffect(() => {
    if (!data?.me) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          show(null);
          set({ signedOut: true });
          api("logout").catch(() => {});
        },
        30 * 60 * 1000,
      );
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [data?.me?.id]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => toast(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);
  async function save(req) {
    const response = await api(req.action, { ...req, year: data.year });
    await refresh(response.year || data.year, false);
    toast("Saved successfully");
    return response;
  }
  async function logout() {
    try {
      await api("logout");
      set({ signedOut: true });
      go("Overview");
    } catch (e) {
      toast(e.message);
    }
  }
  function edit(kind, child, source, initial) {
    show({ kind, child, source, initial });
  }
  function detail(record) {
    show({ record });
  }
  if (!data)
    return (
      <main className="login">
        <Brand />
      </main>
    );
  if (data.signedOut) return <Login refresh={refresh} error={data.error} />;
  const current = latest(data.entries);
  const app = {
    ...data,
    current,
    programmes: current.some((r) => r.kind === "Programmes")
      ? list(current.find((r) => r.kind === "Programmes").items)
      : programmes,
    tasks: reminders(data.children, current, data.proposals),
    go,
    edit,
    detail,
    save,
    writable: data.year >= year,
  };
  const close = () => show(null);
  return (
    <Store.Provider value={app}>
      {data.me.role === "Family" ? (
        <Family logout={logout} />
      ) : (
        <Staff {...route} logout={logout} refresh={refresh} />
      )}
      {modal &&
        (modal.record ? (
          <Detail record={modal.record} close={close} />
        ) : (
          <Editor {...modal} close={close} />
        ))}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </Store.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
import "./responsive.css";
