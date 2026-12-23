import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import { transaction } from "../server/handler.js";
import { service } from "../server/service.js";
import { year, today, latest } from "../shared.js";
import { buildIEP } from "../src/iep-model.js";

test("Assessment-based IEP proposals", async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await db.exec(fs.readFileSync("server/schema.sql", "utf8"));
  const act = service("test", "test");
  const req = (b, ctx) => transaction(db, (q) => act(q, b, ctx));
  const pins = Array.from({ length: 9 }, (_, i) =>
    String(i === 6 ? 3301 : 750 + i).padStart(4, "0"),
  );
  await req({}, { init: true, pins });
  const login = async (pin) => {
    const { token } = await req(
      { action: "login", invite: "test", pin },
      { ip: "test" },
    );
    return (action, extra = {}) => req({ action, ...extra }, { token });
  };
  const [admin, edu, teacher, counsellor, resource, coord, parent] =
    await Promise.all(pins.slice(0, 7).map(login));
  const id = 1;
  const proposal = (user, operation, body = {}) =>
    user("iepProposal", { id, operation, ...body });
  const active = async () =>
    latest(
      (await admin("state")).entries.filter(
        (e) => e.student === id && e.kind === "IEP" && e.status === "Approved",
      ),
    );
  const old = await active();
  const base = old[0].baseline;
  const { uid: other } = await edu("save", {
    id,
    kind: "Assessment",
    data: {
      date: today(),
      skill: "Retell a story",
      domain: "Literacy",
      measure: "Qualitative",
      stage: "Baseline",
      observations: "Orders pictures in pairs.",
    },
  });
  const upload = async (student) =>
    admin("upload", {
      id: student,
      data: {
        category: "External assessment",
        filename: "restricted-" + student + ".pdf",
      },
      bytes: Buffer.from("%PDF-1.7 test").toString("base64"),
    });
  await upload(1);
  await upload(2);
  const state = await admin("state");
  const file = (student) => state.files.find((f) => f.student === student).id;
  const findings = "Use a three-picture sequence.";
  const source = { file: file(1), baseline: other, findings };
  const input = { seq: 0, baselines: [other, base], sources: [source] };
  await t.test("role, year, file and baseline isolation", async () => {
    for (const u of [teacher, counsellor, resource, coord, parent]) {
      await assert.rejects(proposal(u, "read"), /Access denied/);
      await assert.rejects(u("download", { file: file(1) }), /Access denied/);
    }
    await assert.rejects(
      proposal(edu, "generate", { ...input, year: year - 1 }),
      /read-only/,
    );
    for (const invalid of [
      { file: file(2) },
      { findings: " " },
      { baseline: "other" },
    ])
      await assert.rejects(
        proposal(edu, "generate", {
          ...input,
          sources: [{ ...source, ...invalid }],
        }),
      );
    const wrong = state.entries.find(
      (e) => e.kind === "Assessment" && e.student === 2,
    ).uid;
    await assert.rejects(
      proposal(edu, "generate", { seq: 0, baselines: [wrong] }),
      /baseline/,
    );
    await assert.rejects(edu("save", { id, kind: "IEPProposal", data: {} }));
  });
  let r = await proposal(edu, "generate", input);
  const send = (who, op, extra = {}) =>
    proposal(who, op, { seq: r.seq, ...extra });
  const goals = () => r.plan.items.map((i) => i.goal);
  await t.test(
    "linked evidence affects only the selected goal and uses matching follow-up",
    async () => {
      assert.equal(r.plan.status, "Draft");
      assert.match(goals()[0].present, /Orders pictures/);
      assert.ok(goals()[0].strategy.includes(findings));
      assert.ok(!goals()[1].strategy.includes(findings));
      assert.match(goals()[1].present, /80%/);
      assert.deepEqual(await active(), old);
      assert.ok(
        !JSON.stringify((await admin("state")).entries).includes(findings),
      );
      await assert.rejects(send(admin, "approve"));
      await assert.rejects(proposal(edu, "generate", input), /changed/);
    },
  );
  await t.test(
    "denial requires an administrator and reason and leaves the approved plan intact",
    async () => {
      r = await send(edu, "submit", { goals: goals() });
      assert.equal((await admin("state")).proposals[0].status, "In review");
      await assert.rejects(send(edu, "save", { goals: goals() }));
      await assert.rejects(send(edu, "approve"));
      await assert.rejects(send(edu, "deny", { reason: "not allowed" }));
      await assert.rejects(send(admin, "deny", { reason: " " }), /reason/);
      r = await send(admin, "deny", { reason: "Restricted decision note" });
      assert.equal(r.plan.status, "Denied");
      await assert.rejects(send(admin, "approve"));
      assert.deepEqual(await active(), old);
      assert.equal(
        (await proposal(edu, "read")).decisions[0].reason,
        "Restricted decision note",
      );
    },
  );
  await t.test(
    "HoD saves edits, then explicitly activates only the reviewed version",
    async () => {
      r = await proposal(edu, "generate", { ...input, seq: r.seq });
      r = await send(edu, "save", { goals: goals() });
      r = await send(edu, "submit", { goals: goals() });
      const before = r.seq;
      const edits = goals();
      edits[0] = {
        ...edits[0],
        shortTerm: "Retell three events in order",
        shared: "Yes",
        strategy: "Rehearse orally with picture cards.",
      };
      r = await send(admin, "save", { goals: edits });
      assert.deepEqual(await active(), old);
      await assert.rejects(
        proposal(admin, "approve", { seq: before }),
        /changed/,
      );
      r = await send(admin, "approve", { goals: [] });
      const rows = await active();
      assert.equal(rows.length, 2);
      assert.equal(rows[0].uid, old[0].uid);
      assert.equal(rows[1].outcome, edits[0].shortTerm);
      assert.equal(rows[1].shared, "No");
      const s = await admin("state");
      assert.ok(
        JSON.stringify(
          buildIEP({
            child: s.children[0],
            entries: s.entries,
            people: s.people,
          }),
        ).includes(edits[0].shortTerm),
      );
      for (const u of [parent, teacher, resource, coord]) {
        const view = await u("state");
        assert.equal(view.proposals.length, 0);
        assert.doesNotMatch(
          JSON.stringify(view),
          /restricted-1|Restricted decision note|three-picture sequence/,
        );
      }
      assert.equal(
        (await parent("state")).entries.filter((e) => e.kind === "IEP").length,
        1,
      );
    },
  );
  await t.test(
    "direct approval works and a conflicting final goal rolls back the whole decision",
    async () => {
      r = await send(admin, "generate", { baselines: [base] });
      r = await send(admin, "submit", { goals: goals() });
      r = await send(admin, "approve");
      assert.equal(r.plan.status, "Approved");
      r = await send(edu, "generate", { baselines: input.baselines });
      r = await send(edu, "submit", { goals: goals() });
      const snapshot = await active();
      const current = snapshot[0];
      await db.query(
        "insert into entries(uid,student,year,kind,data,author) select uid,student,year,kind,data,author from entries where seq=$1",
        [current.seq],
      );
      await assert.rejects(send(admin, "approve"), /changed/);
      assert.deepEqual((await active())[1], snapshot[1]);
      assert.equal((await proposal(admin, "read")).plan.status, "In review");
    },
  );
});
