import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import { transaction } from "../server/handler.js";
import { service } from "../server/service.js";
import { today, year, clinicalFields } from "../shared.js";
import { overviewFor } from "../src/overview-model.js";

test("Clinical permission is checked on every view, edit and document request and scoped by child and year", async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await db.exec(fs.readFileSync("server/schema.sql", "utf8"));
  const act = service("test-credential", "test");
  const req = (body, ctx) => transaction(db, (q) => act(q, body, ctx));
  const pins = [
    "0820",
    "0821",
    "0822",
    "0823",
    "0824",
    "0825",
    "3200",
    "0826",
    "0827",
  ];
  await req({}, { init: true, pins });
  async function login(pin) {
    const { token } = await req(
      { action: "login", invite: "test", pin },
      { ip: "local" },
    );
    assert.ok(token);
    return (action, extra = {}) => req({ action, ...extra }, { token });
  }
  const users = [];
  for (const pin of pins.slice(0, 7)) users.push(await login(pin));
  const [admin, edu, teacher, counsellor, resource, coordinator, parent] =
    users;
  const get = async (user, id = 1) =>
    (await user("state")).children.find((c) => c.id === id);
  const edit = (user, { id, year, revision, ...data }, extra) =>
    user("profile", { id, revision, data: { ...data, ...extra } });
  const restricted = {
    diagnosis: "TEST-CLINICAL",
    disabilityClassification: "TEST-CLASS",
    associatedDifficulties: "TEST-ASSOCIATED",
    severity: "TEST-SEVERITY",
    severityScope: "Reading",
    assessmentDate: today(),
    medical: "TEST-MEDICAL",
  };
  await edit(admin, await get(admin), restricted);
  await admin("upload", {
    id: 1,
    data: { category: "Psychological", filename: "clinical.pdf" },
    bytes: Buffer.from("%PDF-1.7 test").toString("base64"),
  });
  const file = (await admin("state")).files[0].id;
  for (const user of [
    admin,
    edu,
    teacher,
    counsellor,
    resource,
    coordinator,
    parent,
  ]) {
    const state = await user("state");
    assert.ok(!JSON.stringify(state).includes("TEST-CLINICAL"));
    for (const key of clinicalFields.split(" "))
      assert.ok(!Object.hasOwn(state.children[0], key));
    if ([admin, edu].includes(user)) {
      assert.deepEqual((await user("clinical", { id: 1 })).fields, restricted);
      assert.ok((await user("download", { file })).data);
    } else {
      await assert.rejects(() => user("clinical", { id: 1 }));
      assert.ok(!state.files.some((f) => f.id === file));
      await assert.rejects(() => user("download", { file }));
    }
  }
  assert.deepEqual(
    (await edu("clinical", { id: 1, year: year - 1 })).fields,
    {},
  );
  await assert.rejects(() => edu("clinical", { id: 999 }));
  const profile = await get(resource);
  await assert.rejects(() =>
    edit(resource, profile, { diagnosis: "Overwrite" }),
  );
  await edit(resource, profile, { interests: "Music" });
  assert.deepEqual((await edu("clinical", { id: 1 })).fields, restricted);
  await edit(admin, await get(admin), { educator: "", resource: "2" });
  await assert.rejects(() => edu("clinical", { id: 1 }));
  await assert.rejects(() => edu("download", { file }));
  const reassigned = await get(edu);
  await assert.rejects(
    () => edit(edu, reassigned, { educator: "2" }),
    /administrator/,
  );
  assert.ok(
    (await admin("state")).audit.some(
      (row) =>
        row.action === "Viewed clinical profile" &&
        row.target === "1 / " + year,
    ),
  );
  await admin("account", {
    id: 2,
    data: {
      role: "Special Educator",
      name: "Special Educator",
      status: "Active",
      clinicalAccess: "No",
    },
  });
  const revoked = await login(pins[1]);
  await assert.rejects(() => revoked("clinical", { id: 2 }));
});
test("Child summary keeps only comparable evidence, records zero, and does not score qualitative observations", () => {
  const child = { id: 2, year };
  const base = { student: 2, year, date: today(-1) };
  const goal = {
    ...base,
    uid: "g",
    kind: "IEP",
    status: "Approved",
    attempts: "5",
    targetCount: "4",
    targetChecks: "3",
  };
  const session = {
    ...base,
    kind: "Session",
    goal: "g",
    attendance: "Present",
    attempts: "5",
    successes: "0",
  };
  const rows = [
    goal,
    { ...goal, uid: "q", attempts: undefined, targetCount: undefined },
    { ...session, uid: "s0" },
    { ...session, uid: "s1", date: today(), successes: "5" },
    { ...session, uid: "s2", attempts: "10", successes: "7" },
    { ...session, uid: "s3", student: 3 },
    { ...session, uid: "s4", year: year - 1 },
    { ...session, uid: "s5", date: today(1) },
    { ...session, uid: "s6", attendance: "Absent" },
    { ...session, uid: "s7", goal: "q", observations: "Asked for help" },
    { ...goal, uid: "draft", status: "Draft" },
  ];
  const { goals } = overviewFor(child, rows);
  assert.equal(goals.length, 2);
  assert.deepEqual(
    goals[0].evidence.points.map((p) => p.value),
    [0, 5],
  );
  assert.equal(goals[0].evidence.streak, 1);
  assert.equal(goals[1].evidence.points.length, 0);
  assert.equal(goals[1].evidence.latest.observations, "Asked for help");
});
