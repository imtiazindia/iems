import { build } from "esbuild";
import fs from "node:fs";
import { zipSync } from "fflate";
const files = {};
const result = await build({
  entryPoints: ["server/handler.js"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  write: false,
  external: ["pg-native"],
});
files["index.js"] = result.outputFiles[0].contents;
files["schema.sql"] = fs.readFileSync("server/schema.sql");
files["ca.pem"] = fs.readFileSync(".local/ca.pem");
for (const f of fs.readdirSync("dist", { recursive: true }))
  if (fs.statSync("dist/" + f).isFile())
    files["dist/" + f.replaceAll("\\", "/")] = fs.readFileSync("dist/" + f);
fs.writeFileSync(".local/app.zip", zipSync(files));
