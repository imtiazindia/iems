import { code, school, yearLabel } from "../shared";
import { pretty, api } from "./state";

function encode(value) {
  return String(value).replace(/[\\{}]|[^\x20-\x7e]/g, (ch) => {
    if (ch === "\n") return "\\line ";
    if ("\\{}".includes(ch)) return "\\" + ch;
    const n = ch.charCodeAt(0);
    return "\\u" + (n > 32767 ? n - 65536 : n) + "?";
  });
}
export async function editablePlan(child, goal, author) {
  await api("export", {
    report: "Editable IEP " + code(child.id),
    year: goal.year,
  });
  const sections = [
    "date",
    "status",
    "domain",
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
    "\\b\\fs36 Individualised Education Plan\\b0\\fs22\\par ",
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
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rtf], { type: "application/rtf" }));
  link.download = code(child.id) + "-IEP.rtf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
