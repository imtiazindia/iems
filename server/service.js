import { isDeepStrictEqual } from "node:util";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import {
  year,
  roles,
  assigned,
  lead,
  specialist,
  clinician,
  classroom,
  pick,
  kinds,
  allowed,
  latest,
  stages,
  measures,
  goalStates,
  team,
  list,
  today,
  validDay,
  periodError,
  clinicalFields,
  clinicalAccess,
  clinicalRoles,
  restrictedDocuments,
} from "../shared.js";
import { proposalAction, validateCounts } from "./proposals.js";
import { seed } from "./seed.js";

export class InputError extends Error {}
function check(ok, message = "Access denied") {
  if (!ok) throw new InputError(message);
}
function requireKeys(d, keys) {
  for (const k of keys.split(" "))
    check(typeof d[k] === "string" && d[k].trim(), "Please fill in " + k + ".");
}
const norm = (s) => s.trim().replace(/\s+/g, " ");
const cleanPerson = (p) => pick(p, "id name role student active details");
const reader = (p) => !classroom(p) && p.role !== "Family";
const canFile = (p, category, profile) =>
  category === "Counselling"
    ? clinician(p)
    : specialist(p) &&
      (!restrictedDocuments.includes(category) || clinicalAccess(p, profile));
const clinicalKeys = clinicalFields.split(" ");
function publicProfile(profile) {
  return Object.fromEntries(
    Object.entries(profile).filter(([key]) => !clinicalKeys.includes(key)),
  );
}
const reviewKeys =
  "seq uid kind student year date skill domain outcome progress review status shared";
function visible(p, entries) {
  if (reader(p))
    return entries.filter((e) => e.kind !== "Counselling" || clinician(p));
  const family = p.role === "Family";
  const approved = latest(
    entries.filter((e) => e.kind === "IEP" && e.status === "Approved"),
  );
  const result = approved
    .filter((e) => !family || e.shared === "Yes")
    .map((e) =>
      pick(
        e,
        reviewKeys +
          (family
            ? " familySummary"
            : " strategy accommodations resources criterion"),
      ),
    );
  for (const e of latest(entries)) {
    if (e.kind === "Meeting" && e.shared === "Yes")
      result.push(
        pick(e, "seq uid student year kind purpose date time type location"),
      );
    if (
      e.kind === "Referral" &&
      entries.some((a) => a.uid === e.uid && a.author === p.id)
    )
      result.push(
        pick(e, "uid seq student year kind date reason status priority"),
      );
    if (
      (!family && e.kind === "Accommodation") ||
      (e.kind === "Feedback" && e.author === p.id)
    )
      result.push(e);
  }
  return result;
}
const meta = "uid seq student kind year author at";
function unpack(row) {
  return { ...row.data, ...pick(row, meta) };
}
function validate(d) {
  check(d && typeof d === "object" && !Array.isArray(d), "Invalid form");
  for (const [key, v] of Object.entries(d)) {
    check(
      /^[a-zA-Z][a-zA-Z0-9]*$/.test(key) &&
        !["constructor", "prototype", ...meta.split(" ")].includes(key),
      "Unexpected field",
    );
    check(
      typeof v === "string"
        ? v.length <= 6000
        : ["programmes", "grades", "answers"].includes(key) &&
            Array.isArray(v) &&
            v.length <= 150 &&
            v.every((s) => typeof s === "string" && s.length <= 500),
      "Invalid field",
    );
  }
}
export function service(secret, invite) {
  const hash = (s) => createHmac("sha256", secret).update(s).digest("hex");
  const digest = (s) => hash("pin:" + s);
  const pinOk = (s, family) =>
    typeof s === "string" &&
    /^\d{4}$/.test(s) &&
    (family ? Number(s) >= 1000 && Number(s) <= 5000 : Number(s) < 1000);
  return async function request(q, b, ctx) {
    const { action } = b;
    if (ctx.init) {
      await seed(q, digest, ctx.pins);
      return { ok: true };
    }
    if (action === "login") {
      check(
        invite &&
          typeof b.invite === "string" &&
          hash(b.invite) === hash(invite),
        "Open the private pilot link to sign in.",
      );
      const [{ tries }] = await q(
        `insert into limits values($1,now(),1) on conflict(ip) do update set
 tries=case when limits.since<now()-interval '5 min' then 1 else limits.tries+1 end,
 since=case when limits.since<now()-interval '5 min' then now() else limits.since end returning tries`,
        [hash(ctx.ip)],
      );
      if (tries > 12)
        return { error: "Too many attempts. Try again in five minutes." };
      const [p] = await q("select id from people where active and pin=$1", [
        digest(String(b.pin)),
      ]);
      if (!p) return { error: "Incorrect or inactive PIN." };
      await q("update limits set tries=greatest(tries-1,0) where ip=$1", [
        hash(ctx.ip),
      ]);
      const token = randomBytes(32).toString("hex");
      await q("delete from sessions where expiry<now()");
      await q("insert into sessions values($1,$2,now()+interval '4 hours')", [
        hash(token),
        p.id,
      ]);
      await q(
        "insert into audit(actor,action,target) values($1,'Signed in','Web')",
        [p.id],
      );
      return { token };
    }
    const [p] = await q(
      "select p.* from people p join sessions s on s.person=p.id where s.token=$1 and s.expiry>now() and p.active",
      [hash(ctx.token || "")],
    );
    if (!p) return { signedOut: true };
    if (action === "logout") {
      await q("delete from sessions where token=$1", [hash(ctx.token)]);
      return { logout: true };
    }
    const admin = p.role === "Administrator";
    check(b.id == null || Number.isInteger(b.id), "Invalid record ID");
    const audit = (what, target) =>
      q("insert into audit(actor,action,target) values($1,$2,$3)", [
        p.id,
        what,
        String(target),
      ]);
    const allProfiles = (
      await q("select * from profiles order by student")
    ).map((r) => ({
      ...r.data,
      id: r.student,
      year: r.year,
      revision: r.revision,
    }));
    const profiles = allProfiles.filter((c) => assigned(p, c));
    const y = Number(b.year || year);
    check(Number.isInteger(y) && y >= 2000 && y <= year + 1, "Invalid year");
    const children = profiles.filter((c) => c.year === y);
    const ids = children.map((c) => c.id);
    const byChild = new Map(children.map((child) => [child.id, child]));
    const c = byChild.get(b.id);
    if (action === "iepProposal") {
      check(c && clinicalAccess(p, c));
      return proposalAction({ q, check, audit, p, c, b, admin });
    }
    if (action === "clinical") {
      check(c && clinicalAccess(p, c));
      await audit("Viewed clinical profile", c.id + " / " + y);
      return { revision: c.revision, fields: pick(c, clinicalFields) };
    }
    if (action === "state") {
      const entries = (
        await q(
          "select e.*, p.role as author_role from entries e left join people p on p.id=e.author where ((e.year=$1 and e.student=any($2::int[])) or e.student is null) and e.kind <> 'IEPProposal' order by e.seq",
          [y, ids],
        )
      ).map((row) =>
        row.kind === "Feedback"
          ? { ...unpack(row), fromFamily: row.author_role === "Family" }
          : unpack(row),
      );
      const people = (
        await q(
          "select id,name,role,active,student,details from people order by id",
        )
      )
        .filter((u) => admin || (u.role !== "Family" && reader(p)))
        .map((u) => (admin ? u : pick(u, "id name role active")));
      const files = (
        await q(
          "select id,student,category,filename,at from files where year=$1 and student=any($2::int[])",
          [y, ids],
        )
      ).filter((f) => canFile(p, f.category, byChild.get(f.student)));
      return {
        proposals: await q(
          `select distinct on (student) student, data->>'status' as status
          from entries where kind='IEPProposal' and year=$1 and student=any($2::int[])
          order by student,seq desc`,
          [
            y,
            children
              .filter((child) => clinicalAccess(p, child))
              .map((child) => child.id),
          ],
        ),
        me: cleanPerson(p),
        year: y,
        years: [...new Set([year, ...profiles.map((x) => x.year)])].sort(
          (a, b) => b - a,
        ),
        children: reader(p)
          ? children.map(publicProfile)
          : children.map((x) =>
              pick(x, "id name grade section year strengths interests"),
            ),
        entries: visible(p, entries),
        people,
        files,
        audit: lead(p)
          ? await q("select * from audit order by id desc limit 300")
          : [],
      };
    }
    if (action === "download") {
      const [file] = await q("select * from files where id=$1 and year=$2", [
        b.file,
        y,
      ]);
      check(
        file &&
          ids.includes(file.student) &&
          canFile(p, file.category, byChild.get(file.student)),
      );
      await audit("Downloaded file", file.id);
      return { data: Buffer.from(file.bytes).toString("base64") };
    }
    if (action === "export") {
      await audit("Exported report", String(b.report).slice(0, 100));
      return { ok: true };
    }
    check(y >= year, "Historical records are read-only.");
    const d = b.data || {};
    check(
      action === "account" || !Object.hasOwn(d, "pin"),
      "PINs must be provided separately.",
    );
    validate(d);
    const editingClinical = clinicalKeys.some(
      (key) =>
        Object.hasOwn(d, key) &&
        (key !== "previous" || ["profile", "promote"].includes(action)),
    );
    if (editingClinical) {
      check(
        ["profile", "promote"].includes(action) && clinicalAccess(p, c || d),
        "Clinical access required.",
      );
      if (d.assessmentDate)
        check(
          validDay(d.assessmentDate) && d.assessmentDate <= today(),
          "Check the clinical assessment date.",
        );
    }
    if (action === "account") {
      check(admin && (!b.id || (Number.isInteger(b.id) && b.id !== p.id)));
      requireKeys(d, "name role");
      check(roles.includes(d.role));
      const [old] = b.id
        ? await q("select * from people where id=$1", [b.id])
        : [];
      check(
        !b.id || (old && old.role === d.role),
        "Create a separate account to change roles.",
      );
      const family = d.role === "Family";
      check(!family || (old && old.student));
      check(
        (old && !d.pin) || pinOk(d.pin, family),
        "Enter a valid four-digit PIN in the correct range.",
      );
      const values = [
        norm(d.name),
        d.role,
        d.pin ? digest(d.pin) : old.pin,
        d.status !== "Inactive",
        {
          ...pick(d, "designation department grades programmes"),
          ...(clinicalRoles.includes(d.role)
            ? { clinicalAccess: d.clinicalAccess === "Yes" ? "Yes" : "No" }
            : {}),
        },
      ];
      if (old) {
        await q(
          "update people set name=$1,role=$2,pin=$3,active=$4,details=$5 where id=$6",
          [...values, old.id],
        );
        await q("delete from sessions where person=$1", [old.id]);
        if (
          clinicalRoles.includes(d.role) &&
          (old.details?.clinicalAccess !== "No") !==
            (d.clinicalAccess === "Yes")
        )
          await audit(
            d.clinicalAccess === "Yes"
              ? "Granted clinical access"
              : "Revoked clinical access",
            old.id,
          );
      } else
        await q(
          "insert into people(name,role,pin,active,details) values($1,$2,$3,$4,$5)",
          values,
        );
      await audit(
        old ? "Updated account" : "Created account",
        old?.id || d.name,
      );
      return { ok: true };
    }
    if (action === "profile" || action === "promote") {
      check(specialist(p));
      const promote = action === "promote";

      check(
        !b.id || (c && c.revision === b.revision),
        "Profile changed or unavailable. Refresh the page.",
      );
      if (c && !admin)
        check(
          (d.educator || "") === (c.educator || ""),
          "An administrator must change the assigned special educator.",
        );
      // Preserve restricted fields when an editor receives only the general profile.
      if (c)
        for (const key of clinicalKeys)
          if (Object.hasOwn(c, key) && !Object.hasOwn(d, key)) d[key] = c[key];
      requireKeys(d, "name grade admission dob");
      if (d.enrolmentYear)
        check(
          /^\d{4}$/.test(d.enrolmentYear) &&
            +d.enrolmentYear >= +d.dob.slice(0, 4) &&
            +d.enrolmentYear <= y + 1,
          "Check the year of enrolment.",
        );
      if (d.admissionDate)
        check(
          validDay(d.admissionDate) && d.admissionDate >= d.dob,
          "Check the date of admission.",
        );
      check(d.dob <= today() && validDay(d.dob), "Check date of birth.");
      check(
        Array.isArray(d.programmes) && d.programmes.length,
        "Choose a programme.",
      );
      d.name = norm(d.name);
      d.admission = norm(d.admission).toUpperCase();
      for (const k of team)
        if (d[k])
          check(
            (
              await q(
                "select id from people where id=$1 and role!='Family' and active",
                [d[k]],
              )
            ).length,
            "Invalid staff assignment",
          );
      if (!lead(p))
        check(
          team.some((k) => Number(d[k]) === p.id),
          "Keep yourself assigned to this profile.",
        );
      const identity = d.name.toLowerCase() + d.dob;
      let id = c?.id;
      const target = promote ? y + 1 : y;
      if (promote)
        check(c && y === year, "Choose the current year to promote.");
      if (c)
        await q(
          "update students set admission=$1,identity_key=$2 where id=$3",
          [d.admission, identity, id],
        );
      else {
        check(
          pinOk(b.pin, true),
          "Choose a four-digit parent PIN in the parent range.",
        );
        [{ id }] = await q(
          "insert into students(admission,identity_key) values($1,$2) returning id",
          [d.admission, identity],
        );
        await q(
          "insert into people(name,role,pin,student) values($1,'Family',$2,$3)",
          ["Parent of " + d.name, digest(b.pin), id],
        );
      }
      if (c && !promote)
        await q(
          "update profiles set data=$1,revision=revision+1 where student=$2 and year=$3",
          [d, id, target],
        );
      else
        await q("insert into profiles(student,year,data) values($1,$2,$3)", [
          id,
          target,
          d,
        ]);
      if (promote && b.carry) {
        const plans = latest(
          (
            await q(
              "select * from entries where student=$1 and year=$2 and kind='IEP' order by seq",
              [id, y],
            )
          ).map(unpack),
        );
        for (const e of plans.filter(
          (e) =>
            e.status === "Approved" &&
            !["Achieved", "Discontinued"].includes(e.progress),
        )) {
          const data = {
            ...pick(
              e,
              "skill domain area customArea subarea attempts targetCount targetChecks outcome longTerm shortTerm criterion strategy resources accommodations progress programme owner evaluationMethod",
            ),
            previous: e.uid,
            status: "Draft",
            date: today(),
            present: "Carried from " + y,
            shared: "No",
          };
          await q(
            "insert into entries(uid,student,year,kind,data,author) values($1,$2,$3,'IEP',$4,$5)",
            [randomUUID(), id, target, data, p.id],
          );
        }
      }
      await audit(
        promote ? "Promoted child" : c ? "Updated profile" : "Registered child",
        id + " / " + target,
      );
      if (
        editingClinical &&
        !isDeepStrictEqual(
          pick(d, clinicalFields),
          pick(c || {}, clinicalFields),
        )
      )
        await audit("Updated clinical profile", id + " / " + target);
      return { id, year: target };
    }
    if (action === "upload") {
      check(c && canFile(p, d.category, c));
      requireKeys(d, "category filename");
      const bytes = Buffer.from(b.bytes, "base64");
      check(
        bytes.length <= 2000000 &&
          ["25504446", "89504e47", "ffd8ff"].some((h) =>
            bytes.toString("hex", 0, 4).startsWith(h),
          ),
        "Use PDF, PNG or JPEG up to 2 MB.",
      );
      if (d.category === "Photograph")
        check(
          c.photoConsent === "Yes" && bytes[0] !== 37,
          "Photo consent and an image are required.",
        );
      await q(
        "insert into files(id,student,year,category,filename,bytes) values($1,$2,$3,$4,$5,$6)",
        [randomUUID(), c.id, y, d.category, d.filename, bytes],
      );
      await audit("Uploaded " + d.category, c.id);
      return { ok: true };
    }
    const k = b.kind;
    check(action === "save" && kinds.includes(k) && allowed(p, k));
    const global = ["Template", "Programmes"].includes(k);
    check(global ? !b.id : !!c);
    const related = async (uid) => {
      const [row] = await q(
        "select * from entries where uid=$1 order by seq desc limit 1",
        [uid || ""],
      );
      check(
        row &&
          (row.student === null || (row.student === c?.id && row.year === y)),
        "Linked record unavailable.",
      );
      return unpack(row);
    };
    const old = b.uid ? await related(b.uid) : null;
    if (old) {
      check(
        old.kind === k && old.seq === b.seq,
        "Record changed. Refresh before editing.",
      );
      check(
        !["Feedback", "Assessment", "Counselling"].includes(k) &&
          !(k === "Screening" && old.status === "Complete"),
      );
      if (k === "Session")
        check(
          old.quick === "Yes" &&
            d.quick === "Yes" &&
            old.author === p.id &&
            old.date === today() &&
            old.goal === d.goal,
          "Only the author may correct today's quick observation.",
        );
      if (k === "Referral") check(reader(p));
    }
    if (!global) check(validDay(d.date), "Check the record date.");
    if (k === "IEPPeriod") {
      const error = periodError(d);
      check(!error, error);
      requireKeys(d, "cadence");
      if (!old)
        check(
          !(
            await q(
              "select 1 from entries where student=$1 and year=$2 and kind='IEPPeriod' limit 1",
              [c.id, y],
            )
          ).length,
          "Plan dates have already been set. Refresh to edit them.",
        );
    }
    if (k === "Accommodation" && d.goal) {
      const goal = await related(d.goal);
      check(
        goal.kind === "IEP" && goal.status === "Approved",
        "Choose an approved goal for this child.",
      );
    }
    if (k === "Template" || k === "Programmes") {
      requireKeys(d, k === "Template" ? "name domain items scale" : "items");
      check(
        list(d.items).length <= 100 && list(d.items).length > 0,
        "Use 1 to 100 items.",
      );
    }
    if (k === "Referral") {
      requireKeys(d, "reason");
      if (!reader(p)) {
        check(!old);
        d.status = "New";
      }
    }
    if (k === "Meeting") requireKeys(d, "purpose");
    if (k === "Feedback" || k === "Counselling") requireKeys(d, "observations");
    if (k === "Screening") {
      const template = old || (await related(d.template));
      check(old || template.kind === "Template");
      Object.assign(d, pick(template, "name domain items scale description"));
      check(
        Array.isArray(d.answers) &&
          d.answers.length === list(d.items).length &&
          d.answers.every((a) => !a || list(d.scale).includes(a)),
        "Invalid checklist responses.",
      );
      d.status = d.answers.every(Boolean) ? "Complete" : "In progress";
    }
    if (k === "Assessment") {
      requireKeys(d, "skill domain measure stage");
      check(stages.includes(d.stage) && measures.includes(d.measure));
      if (d.baseline) {
        const base = await related(d.baseline);
        check(
          d.stage !== "Baseline" &&
            base.kind === "Assessment" &&
            base.stage === "Baseline" &&
            base.domain === d.domain &&
            base.skill === d.skill &&
            d.date >= base.date,
          "The follow-up must match the child's baseline skill and domain and occur on or after it.",
        );
      }
      if (d.measure === "Qualitative") {
        requireKeys(d, "observations");
        delete d.score;
      } else {
        requireKeys(d, "score");
        check(
          Number.isFinite(Number(d.score)) &&
            Number(d.score) >= 0 &&
            (d.measure !== "Percentage accuracy" || Number(d.score) <= 100),
          "Check your score.",
        );
      }
    }
    if (k === "IEP") {
      requireKeys(d, "domain skill outcome present review criterion progress");
      check(goalStates.includes(d.progress));
      validateCounts(d, check);
      if (d.progress === "Discontinued") requireKeys(d, "justification");
      if (!old || (!old.baseline && old.previous && d.baseline)) {
        const a = await related(d.baseline);
        check(
          a.kind === "Assessment" && a.stage === "Baseline",
          "Select a baseline assessment.",
        );
      } else check(old.baseline === d.baseline);
      if (["Approved", "Returned"].includes(d.status)) {
        check(
          admin && old?.status === "In review",
          "Submit for review before a decision.",
        );
        const proposed = (o) =>
          Object.fromEntries(
            Object.entries(o).filter(
              ([key]) =>
                !meta.split(" ").includes(key) &&
                !["status", "decision"].includes(key),
            ),
          );
        check(
          isDeepStrictEqual(proposed(old), proposed(d)),
          "Review the saved version before approval.",
        );
      } else check(["Draft", "In review"].includes(d.status));
    }

    if (k === "Session" && d.mode === "Group") requireKeys(d, "group");
    if (k === "Session" || k === "Plan") {
      const goal = await related(d.goal);
      check(
        goal.kind === "IEP" && goal.status === "Approved",
        "Choose an approved goal.",
      );
      if (k === "Session" && d.quick === "Yes") {
        check(
          d.date === today() &&
            d.attendance === "Present" &&
            goal.progress !== "Discontinued",
        );
        requireKeys(d, "setting observations");
        if (goal.attempts) {
          check(
            d.attempts === goal.attempts &&
              /^(0|[1-9][0-9]{0,2})$/.test(d.successes) &&
              +d.successes <= +goal.attempts,
            "Check the number of successful attempts.",
          );
          d.score = d.successes + "/" + goal.attempts;
        } else check(!d.attempts && !d.successes && !d.score);
        d.performance = d.observations;
      }
      requireKeys(
        d,
        k === "Session"
          ? "activity attendance programme"
          : "programme frequency duration",
      );
    }
    const uid = old?.uid || randomUUID();
    await q(
      "insert into entries(uid,student,year,kind,data,author) values($1,$2,$3,$4,$5,$6)",
      [uid, global ? null : c.id, y, k, d, p.id],
    );
    await audit(
      (old ? "Revised " : "Created ") + k + (d.status ? " · " + d.status : ""),
      [c?.id, uid].filter(Boolean).join(" / "),
    );
    return { uid };
  };
}
