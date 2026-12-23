import fs from "node:fs";
import pg from "pg";
import { InputError, service } from "./service.js";
const env = process.env;
const act = service(env.KEY, env.INVITE);
const headers = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "strict-transport-security": "max-age=31536000",
  "referrer-policy": "no-referrer",
  "content-security-policy":
    "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
};
export async function transaction(db, op) {
  await db.query("begin");
  try {
    await db.query("lock table limits in share row exclusive mode");
    const result = await op(
      async (sql, args = []) => (await db.query(sql, args)).rows,
    );
    await db.query("commit");
    return result;
  } catch (err) {
    await db.query("rollback");
    throw err;
  }
}
export function errorResult(err) {
  if (err instanceof InputError) return { error: err.message };
  if (err.code === "23505")
    return {
      error: err.constraint?.includes("pin")
        ? "PIN already assigned. Choose another PIN."
        : "Duplicate registration. Check admission number, name, birth date and academic year.",
    };
  console.error("Request failed", err.name, err.code);
  return { error: "Unable to complete this request. Please retry." };
}
export async function handler(event) {
  const init = !event.requestContext && event.initialize === true;
  const path = event.rawPath;
  const method = event.requestContext?.http?.method;
  if (!init && method === "GET") {
    const file = "dist" + (path === "/" ? "/index.html" : path);
    const type = {
      html: "text/html; charset=utf-8",
      png: "image/png",
      svg: "image/svg+xml",
      js: "text/javascript",
      css: "text/css",
      woff2: "font/woff2",
    }[file.split(".").pop()];
    if (
      !type ||
      !/^dist\/[a-zA-Z0-9_./-]+$/.test(file) ||
      file.includes("..") ||
      !fs.existsSync(file)
    )
      return { statusCode: 404, headers, body: "Not found" };
    return {
      statusCode: 200,
      headers: {
        ...headers,
        "content-type": type,
        ...(file.startsWith("dist/assets/")
          ? { "cache-control": "public, max-age=86400, immutable" }
          : {}),
      },
      isBase64Encoded: true,
      body: fs.readFileSync(file).toString("base64"),
    };
  }
  if (
    !init &&
    (method !== "POST" ||
      path !== "/api" ||
      event.headers?.["content-type"] !== "application/json")
  )
    return { statusCode: 400, headers, body: "Invalid request" };
  const client = new pg.Client({
    host: env.HOST,
    database: "iems",
    user: init ? "iems_owner" : "iems_app",
    password: init ? event.owner : env.PASSWORD,
    ssl: { ca: fs.readFileSync("ca.pem", "utf8"), rejectUnauthorized: true },
    connectionTimeoutMillis: 7000,
  });
  let out;
  try {
    await client.connect();
    if (init) {
      await client.query(fs.readFileSync("schema.sql", "utf8"));
      if (!/^[A-F0-9]{48}$/.test(env.PASSWORD)) throw Error("Configuration");
      if (
        !(await client.query("select 1 from pg_roles where rolname='iems_app'"))
          .rowCount
      )
        await client.query(
          "create role iems_app login password '" + env.PASSWORD + "'",
        );
      await client.query(
        "grant usage on schema public to iems_app;grant select,insert on all tables in schema public to iems_app;grant update on people,profiles,students,limits to iems_app;grant delete on sessions to iems_app;grant usage on all sequences in schema public to iems_app;revoke update on entries from iems_app",
      );
    }
    const b = init ? {} : JSON.parse(event.body);
    const token = event.cookies
      ?.find((s) => s.startsWith("__Host-iems="))
      ?.split("=")[1];
    out = await transaction(client, (q) =>
      act(q, b, {
        token,
        init,
        pins: event.pins,
        ip: event.requestContext?.http?.sourceIp,
      }),
    );
  } catch (err) {
    out = errorResult(err);
  } finally {
    await client.end();
  }
  if (init) return out;
  const cookies = [];
  if (out.token || out.logout)
    cookies.push(
      "__Host-iems=" +
        (out.token || "") +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        (out.logout ? 0 : 14400),
    );
  delete out.token;
  return {
    statusCode: 200,
    headers: { ...headers, "content-type": "application/json" },
    cookies,
    body: JSON.stringify(out),
  };
}
