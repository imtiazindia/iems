import { defineConfig } from "vite";
import fs from "node:fs";
import { service } from "./server/service.js";
import { transaction, errorResult } from "./server/handler.js";
import { randomBytes } from "node:crypto";
export default defineConfig({
  plugins: [
    {
      name: "pilot-dev",
      async configureServer(server) {
        const { PGlite } = await import("@electric-sql/pglite");
        const db = await PGlite.create();
        await db.exec(fs.readFileSync("server/schema.sql", "utf8"));
        const act = service(randomBytes(32), "local");
        const pins = process.env.IEMS_DEV_PINS?.split(",") || [
          "0910",
          "0911",
          "0912",
          "0913",
          "0914",
          "0915",
          "3000",
          "0916",
          "0917",
        ];
        const run = (data, ctx) => transaction(db, (q) => act(q, data, ctx));
        await run({}, { init: true, pins });
        server.middlewares.use("/api", async (req, res) => {
          if (
            req.method !== "POST" ||
            req.headers["content-type"] !== "application/json" ||
            !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
              req.socket.remoteAddress,
            )
          ) {
            res.statusCode = 403;
            res.end();
            return;
          }
          try {
            let body = "";
            for await (const part of req) body += part;
            const response = await run(JSON.parse(body), {
              ip: "local",
              token: req.headers.cookie?.match(/dev=([^;]+)/)?.[1],
            });
            if (response.token || response.logout)
              res.setHeader(
                "Set-Cookie",
                "dev=" +
                  (response.token || "") +
                  "; HttpOnly; Path=/; SameSite=Strict",
              );
            delete response.token;
            res.end(JSON.stringify(response));
          } catch (e) {
            console.error(e.message);
            res.end(JSON.stringify(errorResult(e)));
          }
        });
      },
    },
  ],
});
