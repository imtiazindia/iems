import { code, school, yearLabel } from "../shared";
import { pretty, api } from "./state";

import { escape as encode, downloadRTF } from "./iep-export";
export async function editablePlan(child, goal, author) {
  await api("export", {
    report: "Editable goal " + code(child.id),
    year: goal.year,
  });
  const sections = [
    "date",
    "status",
    "domain",
    "area",
    "customArea",
    "subarea",
    "evaluationMethod",
    "findings",
    "background",
    "strengths",
    "present",
    "skill",
    "longTerm",
    "shortTerm",
    "outcome",
    "conditions",
    "support",
    "criterion",
    "mastery",
    "strategy",
    "accommodations",
    "resources",
    "programme",
    "frequency",
    "duration",
    "owner",
    "review",
    "input",
    "midline",
    "endline",
    "recommendations",
    "progress",
    "decision",
  ];
  const rtf = [
    "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\uc1\\f0\\fs22",
    "\\b\\fs36 Individualised Education Plan - goal\\b0\\fs22\\par ",
    encode([school, yearLabel(goal.year), code(child.id)].join("   ")) +
      "\\par ",
    "\\b " + encode(child.name) + "\\b0  " + encode(child.grade) + "\\par ",
    ...sections
      .filter((k) => goal[k])
      .map(
        (k) =>
          "\\par\\b " +
          encode(pretty(k)) +
          "\\b0\\par " +
          encode(goal[k]) +
          "\\par ",
      ),
    "\\par Saved by " +
      encode(author) +
      "\\par Editable copy. Check IEMS for the approved version.}",
  ].join("\n");
  downloadRTF(rtf, code(child.id) + "-goal");
}
