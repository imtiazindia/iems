import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { transaction } from "../server/handler.js";
import { service } from "../server/service.js";
import { today, year } from "../shared.js";
const act = service("development-only", "test");
const pins = [
  "0810",
  "0811",
  "0812",
  "0813",
  "0814",
  "0815",
  "4000",
  "0816",
  "0817",
];
test("Fictional pilot lifecycle and permissions", async (t) => {
  const db = await PGlite.create();
  await db.exec(fs.readFileSync("server/schema.sql", "utf8"));
  const request = (body, ctx = {}) => transaction(db, (q) => act(q, body, ctx));
  await request({}, { init: true, pins });
  async function login(pin) {
    const { token } = await request(
      { action: "login", invite: "test", pin },
      { ip: "test" },
    );
    assert.ok(token);
    return (action, params = {}) => request({ action, ...params }, { token });
  }
  const admin = await login(pins[0]),
    edu = await login(pins[1]),
    teacher = await login(pins[2]),
    counsellor = await login(pins[3]),
    parent = await login(pins[6]);
  const state = await admin("state");
  assert.equal(state.children.length, 12);
  const profile = {
    name: "Pilot Child",
    grade: "LKG",
    admission: "test-001",
    dob: "2021-07-09",
    programmes: ["Early Intervention"],
    educator: "2",
  };
  const { id } = await admin("profile", { pin: "4500", data: profile });
  await assert.rejects(() => admin("profile", { pin: "4501", data: profile }), {
    code: "23505",
  });
  const save = (kind, data, more = {}) =>
    edu("save", { kind, id, data: { date: today(), ...data }, ...more });
  await save("Referral", { reason: "Observation", status: "New" });
  const { uid: template } = await admin("save", {
    kind: "Template",
    data: {
      name: "Pilot",
      domain: "Literacy",
      items: "Reads\nWrites",
      scale: "A\nB",
    },
  });
  const { uid: screen } = await save("Screening", {
    template,
    answers: ["A", ""],
  });
  const find = async (uid) =>
    (await edu("state")).entries.filter((e) => e.uid === uid).at(-1);
  assert.equal((await find(screen)).status, "In progress");
  await save(
    "Screening",
    { template, answers: ["A", "B"] },
    { uid: screen, seq: (await find(screen)).seq },
  );
  assert.equal((await find(screen)).status, "Complete");
  const data = {
    skill: "Read",
    domain: "Literacy",
    measure: "Percentage accuracy",
  };
  const { uid: baseline } = await save("Assessment", {
    ...data,
    stage: "Baseline",
    score: "40",
  });
  for (const [stage, score] of [
    ["Midline", "60"],
    ["Endline", "80"],
  ])
    await save("Assessment", { ...data, stage, score });
  const draft = {
    ...data,
    date: today(),
    baseline,
    progress: "In progress",
    outcome: "Read 5 words",
    present: "40%",
    criterion: "Observation",
    review: today(30),
    status: "Draft",
    shared: "Yes",
  };
  const { uid } = await save("IEP", draft);
  const updated = { ...draft, outcome: "Read 6 words", status: "In review" };
  await save("IEP", updated, { uid, seq: (await find(uid)).seq });
  const approve = {
    uid,
    id,
    seq: (await find(uid)).seq,
    kind: "IEP",
    data: { ...updated, status: "Approved" },
  };
  await assert.rejects(() => edu("save", approve));
  await assert.rejects(() =>
    admin("save", {
      ...approve,
      data: { ...approve.data, outcome: "Changed during review" },
    }),
  );
  await admin("save", approve);
  const dates = {
    date: today(),
    longStart: year + "-04-01",
    longEnd: year + 1 + "-03-31",
    shortStart: year + "-07-01",
    shortEnd: year + "-09-30",
    cadence: "Quarterly",
  };
  await assert.rejects(
    () => save("IEPPeriod", { ...dates, shortStart: year - 1 + "-07-01" }),
    /within/,
  );
  const { uid: period } = await save("IEPPeriod", dates);
  await assert.rejects(() => save("IEPPeriod", dates), /already been set/);
  const currentPeriod = { uid: period, seq: (await find(period)).seq };
  await save("IEPPeriod", { ...dates, cadence: "Monthly" }, currentPeriod);
  await assert.rejects(
    () => save("IEPPeriod", dates, currentPeriod),
    /Record changed/,
  );
  assert.equal((await find(period)).cadence, "Monthly");
  const followUp = {
    date: today(),
    ...data,
    stage: "Midline",
    baseline,
    score: "80",
  };
  await assert.rejects(
    () => save("Assessment", { ...followUp, skill: "Other" }),
    /baseline skill/,
  );
  await assert.rejects(
    () => admin("save", { kind: "Assessment", id: 1, data: followUp }),
    /Linked record/,
  );
  await save("Assessment", followUp);
  await save("Accommodation", {
    goal: uid,
    status: "In use",
    strategy: "Word bank",
  });
  await assert.rejects(
    () =>
      save("Accommodation", {
        goal: baseline,
        status: "In use",
        strategy: "Word bank",
      }),
    /approved goal/,
  );
  for (const user of [parent, teacher]) {
    await assert.rejects(() =>
      user("save", { kind: "IEPPeriod", id: 1, data: dates }),
    );
    assert.ok(
      !(await user("state")).entries.some((e) => e.kind === "IEPPeriod"),
    );
  }
  await save("Session", {
    goal: uid,
    activity: "Practice",
    attendance: "Present",
    programme: "Early Intervention",
  });
  await assert.rejects(() =>
    teacher("save", {
      id,
      kind: "Feedback",
      data: { date: today(), observations: "Out of scope" },
    }),
  );
  const family = await login("4500");
  assert.equal((await family("state")).entries.length, 1);
  assert.equal((await family("state")).children[0].admission, undefined);
  await family("save", {
    id,
    kind: "Feedback",
    data: { date: today(), observations: "Practice" },
  });
  const relevant = await parent("state");
  assert.equal(relevant.children.length, 1);
  assert.ok(relevant.entries.every((r) => r.student === 1 && !r.present));
  await teacher("save", {
    id: 1,
    kind: "Feedback",
    data: { date: today(), observations: "Classroom" },
  });
  await counsellor("save", {
    id: 1,
    kind: "Counselling",
    data: { date: today(), observations: "Restricted" },
  });
  for (const user of [parent, edu, admin, teacher])
    assert.ok(
      !(await user("state")).entries.some((e) => e.kind === "Counselling"),
    );
  assert.ok(
    (await counsellor("state")).entries.some((e) => e.kind === "Counselling"),
  );
  assert.equal((await admin("state", { year: year - 1 })).children.length, 1);
  await assert.rejects(() => admin("save", { ...approve, year: year - 1 }));
  await admin("promote", {
    id,
    revision: 1,
    data: { ...profile, grade: "UKG" },
    carry: true,
  });
  assert.equal(
    (await admin("state", { year: year + 1 })).entries.filter(
      (e) => e.kind === "IEP",
    ).length,
    1,
  );
  assert.ok(
    (await admin("state")).audit.some((e) => e.action.includes("Approved")),
  );
  const bytes = Buffer.from("%PDF-1.7 dummy").toString("base64");
  await counsellor("upload", {
    id: 1,
    data: { category: "Counselling", filename: "notes.pdf" },
    bytes,
  });
  const file = (await counsellor("state")).files[0].id;
  assert.equal((await counsellor("download", { file })).data, bytes);
  for (const user of [parent, edu, admin, teacher]) {
    assert.equal((await user("state")).files.length, 0);
    await assert.rejects(() => user("download", { file }));
  }
  await admin("account", {
    id: 3,
    data: { role: "Class Teacher", name: "Teacher", status: "Inactive" },
  });
  assert.equal((await teacher("state")).signedOut, true);
  await assert.rejects(() =>
    request(
      { action: "login", pin: pins[0], invite: "invalid" },
      { ip: "unknown" },
    ),
  );
  const copy = await db.dumpDataDir();
  const restored = await PGlite.create({ loadDataDir: copy });
  assert.equal(
    (await restored.query("select count(*)::int as total from students"))
      .rows[0].total,
    13,
  );
  await restored.close();
  await db.close();
});
