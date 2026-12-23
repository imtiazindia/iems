import {
  reportTitle,
  goalHead,
  signHead,
  signRows,
  before,
  after,
  lines,
} from "./iep-model.js";
import { code } from "../shared.js";
export function blocks(model) {
  const out = [
    ["title", reportTitle],
    ["note", model.subtitle],
    ["meta", model.header],
    ["label", "Duration of Goals"],
    ["meta", model.periods],
  ];
  if (model.ageDate !== model.generated)
    out.push(["note", "Age at " + model.ageDate]);
  for (const a of model.areas) {
    out.push(["section", a.name.toUpperCase()]);
    if (!a.targets.length) {
      out.push(["note", "No goal included in this report."]);
      continue;
    }
    for (const [key, id] of before) out.push(["box", key, lines(a, id)]);
    out.push([
      "table",
      goalHead,
      a.targets.map((t) => t.values.map((v) => v || "Not recorded")),
    ]);
    for (const [key, id] of after) out.push(["label", key, lines(a, id)]);
  }
  out.push(["note", model.signLabel], ["table", signHead, signRows(model)]);
  return out;
}
export function escape(text) {
  return String(text).replace(/[\\{}]|[^\x20-\x7e]/g, (ch) => {
    if (ch === "\n") return "\\line ";
    if ("\\{}".includes(ch)) return "\\" + ch;
    const n = ch.charCodeAt(0);
    return "\\u" + (n > 32767 ? n - 65536 : n) + "?";
  });
}
function rtfTable(head, rows) {
  const sign = head === signHead;
  const edges = sign ? [3950, 7600, 9800] : [4180, 7700, 9800];
  const border = ["t", "b", "l", "r"]
    .map((side) => "\\clbrdr" + side + "\\brdrs\\brdrw9")
    .join("");
  return (
    [head, ...rows]
      .map(
        (r, i) =>
          "\\trowd\\trgaph100\\trrh" +
          (sign && i ? 820 : 380) +
          (i ? "" : "\\trhdr") +
          edges.map((edge) => border + "\\cellx" + edge).join("") +
          r
            .map(
              (v) =>
                "\\pard\\intbl\\sa65\\sb65\\fs21 " +
                (i ? "" : "\\b ") +
                escape(v) +
                (i ? "" : "\\b0 ") +
                "\\cell ",
            )
            .join("") +
          "\\row\n",
      )
      .join("") + "\\pard\\par\n"
  );
}
export function asRTF(model) {
  return [
    "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Times New Roman;}}\\paperw11906\\paperh16838\\margl1000\\margr1000\\margt950\\margb950\\uc1\\f0\\fs22",
    ...blocks(model).map(([type, key, values]) => {
      if (type === "table") return rtfTable(key, values);
      if (type === "meta")
        return key
          .map(
            ([label, v]) =>
              "\\pard\\sa60\\b " +
              escape(label) +
              "\\b0  " +
              escape(v || "Not recorded") +
              "\\par",
          )
          .join("\n");
      const style = {
        title: "\\qc\\fs31\\b\\ul",
        section: "\\fs25\\b\\ul\\sb160",
        note: "\\fs20\\i",
        label: "\\b\\ul",
        box: "\\b\\ul",
      }[type];
      return (
        "\\pard\\sa80\\keepn{" +
        style +
        " " +
        escape(key) +
        "}\\par\n" +
        (values || [])
          .map((line) => "\\pard\\li220\\sa70 " + escape(line) + "\\par")
          .join("\n")
      );
    }),
    "}",
  ].join("\n");
}
export async function exportIEP(model, c, format) {
  const name = code(c.id) + "-IEP-" + c.year;
  if (format === "PDF") {
    window.print();
    return;
  }
  if (format === "Excel") {
    const { default: write } = await import("write-excel-file/browser");
    const data = [];
    function row(values, strong = false) {
      data.push(
        values.map((v) => ({
          value: v || "",
          type: String,
          fontWeight: strong ? "bold" : "normal",
          wrap: true,
          alignVertical: "top",
        })),
      );
    }
    for (const [type, key, values] of blocks(model)) {
      if (type === "meta")
        key.forEach((r) => row([r[0], r[1] || "Not recorded"]));
      else if (type === "table") {
        row(key, true);
        values.forEach((r) => row(r));
      } else {
        row([key], true);
        values?.forEach((v) => row([v]));
      }
    }
    await write(data, {
      columns: [{ width: 58 }, { width: 52 }, { width: 34 }],
    }).toFile(name + ".xlsx");
    return;
  }
  downloadRTF(asRTF(model), name);
}
export function downloadRTF(text, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "application/rtf" }),
  );
  link.download = name + ".rtf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
