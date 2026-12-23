import { today, year, ratings, domains, programmes } from "../shared.js";
import { randomUUID } from "node:crypto";
export async function seed(q, digest, pins) {
  if ((await q("select id from people limit 1")).length) return;
  const people = [];
  for (const [i, [name, role]] of [
    ["Ritu Sharma", "Administrator"],
    ["Anita Das", "Special Educator"],
    ["Kiran Rao", "Class Teacher"],
    ["Meera Sen", "Counsellor"],
    ["Arun Roy", "Resource Teacher"],
    ["Nisha Khan", "Coordinator"],
    ["Saira Verma", "Class Teacher"],
    ["Nikhil Joshi", "Class Teacher"],
  ].entries()) {
    const [p] = await q(
      "insert into people(name,role,pin) values($1,$2,$3) returning id",
      [name, role, digest(pins[i > 5 ? i + 1 : i])],
    );
    people.push(p.id);
  }
  async function add(student, kind, data, y = year, author = people[0]) {
    const uid = randomUUID();
    await q(
      "insert into entries(uid,student,year,kind,data,author) values($1,$2,$3,$4,$5,$6)",
      [uid, student, y, kind, data, author],
    );
    return uid;
  }
  await add(null, "Programmes", { items: programmes.join("\n") });
  for (const [domain, items] of [
    [
      "Literacy",
      "Identifies uppercase letters\nMatches sounds to letters\nReads familiar words",
    ],
    [
      "Numeracy",
      "Counts objects to ten\nMatches quantities to numerals\nOrders numerals",
    ],
    [
      "Classroom readiness",
      "Follows a two-step instruction\nOrganises learning materials\nTransitions between activities",
    ],
  ]) {
    await add(null, "Template", {
      name: domain + " observations",
      domain,
      items,
      scale: ratings.join("\n"),
      description:
        "Observe in a familiar learning activity. Record the support used.",
    });
  }
  const names = [
    "Aarav Sharma",
    "Diya Rao",
    "Kabir Singh",
    "Aanya Nair",
    "Samir Shah",
    "Zoya Malik",
    "Ishaan Bose",
    "Tara Patel",
    "Vihaan Roy",
    "Sana Ali",
    "Rohan Das",
    "Mira Sen",
  ];
  for (const [i, name] of names.entries()) {
    const admission = "MG" + (2401 + i),
      grade = "Grade " + [4, 2, 3, 1, 5][i % 5],
      dob = year - 6 - Number(grade.slice(-1)) + "-06-12";
    const [{ id }] = await q(
      "insert into students(admission,identity_key) values($1,$2) returning id",
      [admission, name.toLowerCase() + dob],
    );
    const c = {
      name,
      admission,
      dob,
      grade,
      section: i % 2 ? "B" : "A",
      programmes: [programmes[1 + (i % 3)]],
      strengths: "Visual memory and pattern matching",
      interests: "Music, drawing and puzzles",
      guardian: "Demo guardian " + (i + 1),
      consent: "Recorded",
      teacher: String(people[[2, 6, 7][i % 3]]),
      educator: String(people[1]),
      counsellor: String(people[3]),
      resource: String(people[4]),
      coordinator: String(people[5]),
    };
    await q("insert into profiles(student,year,data) values($1,$2,$3)", [
      id,
      year,
      c,
    ]);
    await q(
      "insert into people(name,role,student,pin) values($1,'Family',$2,$3)",
      ["Parent of " + name, id, digest(String(Number(pins[6]) + i))],
    );
    if (i === 0)
      await q("insert into profiles(student,year,data) values($1,$2,$3)", [
        id,
        year - 1,
        { ...c, grade: "Grade 3" },
      ]);
    const skill =
        i % 2 ? "Count objects to 20" : "Identify 20 uppercase letters",
      domain = domains[4 + (i % 2)];
    const base = {
      domain,
      skill,
      measure: "Percentage accuracy",
      score: "40",
      stage: "Baseline",
      date: today(-140),
      observations: "Responds well to visual cues.",
      support: "Full prompts",
      strengths: c.strengths,
    };
    const baseline = await add(id, "Assessment", base);
    if (i < 3)
      for (const [stage, score, offset] of [
        ["Midline", "60", -72],
        ["Endline", "80", -12],
      ])
        await add(id, "Assessment", {
          ...base,
          date: today(offset),
          stage,
          score,
          support: stage === "Midline" ? "Verbal prompts" : "Independent",
        });
    if (i === 0) {
      await add(
        id,
        "Assessment",
        { ...base, date: year - 1 + "-09-10", score: "25" },
        year - 1,
      );
      await add(id, "Meeting", {
        date: today(6),
        purpose: "Parent meeting – IEP discussion",
        type: "Parent meeting",
        shared: "Yes",
        participants: "Parent and special educator",
      });
    }
    if (i < 10) {
      const goal = await add(id, "IEP", {
        date: today(-130),
        baseline,
        domain,
        skill,
        present: "40% accuracy with full prompts",
        outcome: "80% accuracy across three observations",
        criterion: "Weekly observation",
        strategy: "Use visual cards and short practice sets.",
        strengths: c.strengths,
        owner: "Anita Das",
        review: today(i === 0 ? -2 : 12 + i * 3),
        status: i < 8 ? "Approved" : "In review",
        progress: i === 3 ? "Achieved" : "In progress",
        shared: "Yes",
        accommodations: "Allow additional response time.",
        programme: c.programmes[0],
        frequency: "Weekly",
        duration: "25",
      });
      if (i < 8)
        for (let j = 0; j < 3; j++) {
          let date = new Date();
          date.setUTCDate(2);
          date.setUTCMonth(
            date.getUTCMonth() -
              [
                5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 0, 0, 1, 0, 3, 1, 4, 2, 0, 1,
                0, 3, 0,
              ][i * 3 + j],
          );
          await add(
            id,
            "Session",
            {
              date: date.toISOString().slice(0, 10),
              programme: c.programmes[0],
              goal,
              activity: "Guided practice with picture cards",
              setting: "Structured session",
              attendance: "Present",
              duration: "25",
              observations: "Completed the activity with verbal prompts.",
            },
            year,
            people[1],
          );
        }
    }
    if (i >= 8)
      await add(id, "Referral", {
        reason: "Review classroom participation",
        area: "Communication",
        status: "Under review",
        priority: "Routine",
        date: today(-8),
        due: today(i - 7),
      });
  }
  await q(
    "insert into audit(actor,action,target) values($1,'Initialised fictional pilot','Maple Grove School')",
    [people[0]],
  );
}
