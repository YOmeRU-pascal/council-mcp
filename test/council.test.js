"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { loadConfig } = require("../config");
const { ask, council } = require("../council");
const { readFiles, split } = require("../files");

// A fake provider: the model id picks how it behaves.
const seen = [];
let web, dir, models;
const event = (o) => `data: ${JSON.stringify(o)}\n\n`;
const word = (content, finish_reason = null) => event({ choices: [{ delta: { content }, finish_reason }] });

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "council-"));
  web = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => raw += d).on("end", async () => {
      const body = JSON.parse(raw);
      seen.push({ ...body, auth: req.headers.authorization });
      const last = body.messages.at(-1).content;
      if (body.model === "quota") return res.writeHead(429).write("usage limit"); // body never ends
      if (body.model === "open") { res.writeHead(200, { "content-type": "text/event-stream" }); return res.write(word("fine", "stop") + "data: [DONE]\n\ndata: junk\n\n"); }
      if (body.model === "slow") {
        res.writeHead(200, { "content-type": "application/json" });
        for (const c of JSON.stringify({ choices: [{ message: { content: "slow" }, finish_reason: "stop" }] }).match(/.{1,20}/g)) { res.write(c); await new Promise((r) => setTimeout(r, 60)); }
        return res.end();
      }
      if (body.model === "broken") return res.writeHead(500).end("boom");
      if (body.model === "plain") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ choices: [{ message: { content: "whole" }, finish_reason: "stop" }] }));
      if (body.model === "flaky" && last.includes("this is PART 1/")) return res.writeHead(500).end("boom");
      res.writeHead(200, { "content-type": "text/event-stream" });
      if (body.model === "cut") return res.end(word("half an ans"));
      if (body.model === "silent") return res.write(": waiting\n\n");
      if (body.model === "long") return res.end(word("text", "length"));
      if (body.model === "split") { // cut in the middle of the two bytes of "ş"
        const bytes = Buffer.from(word("güneş", "stop"));
        const at = bytes.indexOf(Buffer.from("ş")) + 1;
        res.write(bytes.subarray(0, at));
        await new Promise((r) => setTimeout(r, 30));
        return res.end(bytes.subarray(at));
      }
      res.end(word(`echo ${last.length}`) + word("", "stop") + "data: [DONE]\n\n");
    });
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));
  const ids = ["ok", "quota", "broken", "plain", "flaky", "cut", "silent", "long", "split", "open", "slow"];
  const cfg = {
    providers: { fake: { baseUrl: `http://127.0.0.1:${web.address().port}/v1/`, apiKeyEnv: "FAKE_KEY" } },
    models: Object.fromEntries(ids.map((id) => [id, { provider: "fake", id }])),
  };
  cfg.models.quota.fallback = "ok";
  cfg.models.silent.idleMs = cfg.models.slow.idleMs = cfg.models.open.idleMs = cfg.models.quota.idleMs = 150;
  cfg.models.ok.chunkChars = cfg.models.flaky.chunkChars = 2000;
  fs.writeFileSync(path.join(dir, "c.json"), JSON.stringify(cfg));
  models = loadConfig(path.join(dir, "c.json"), { FAKE_KEY: "k1" });
});
after(() => { web.closeAllConnections(); web.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const tmp = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };

test("streams an answer and sends the key", async () => {
  assert.equal(await ask(models, "ok", { prompt: "hi" }), "echo 2");
  assert.equal(seen.at(-1).auth, "Bearer k1");
});
test("reads a server that ignores streaming", async () => assert.equal(await ask(models, "plain", { prompt: "hi" }), "whole"));
test("keeps a character split across packets whole", async () => assert.equal(await ask(models, "split", { prompt: "hi" }), "güneş"));
test("a spent quota goes to the fallback and says so", async () => assert.match(await ask(models, "quota", { prompt: "hi" }), /^\[QUOTA: quota -> ok\]\necho 2/));
test("other failures are reported, not rerouted", async () => assert.rejects(ask(models, "broken", { prompt: "hi" }), /HTTP 500/));
test("half an answer is an error", async () => assert.rejects(ask(models, "cut", { prompt: "hi" }), /ended before/));
test("silence times out", async () => assert.rejects(ask(models, "silent", { prompt: "hi" }), /no data for 0.15s/));
test("a finished answer does not wait for the connection to close", async () => assert.equal(await ask(models, "open", { prompt: "hi" }), "fine"));
test("slow but steady data does not time out", async () => assert.equal(await ask(models, "slow", { prompt: "hi" }), "slow"));
test("an answer cut by the length limit is marked", async () => assert.match(await ask(models, "long", { prompt: "hi" }), /WARNING/));

test("a big file is read in parts, then merged", async () => {
  const from = seen.length;
  const text = await ask(models, "ok", { prompt: "find", files: [tmp("big.txt", "a line of text\n".repeat(400))] });
  const parts = Number(text.match(/read in (\d+) parts\]/)[1]);
  assert.ok(parts > 2);
  assert.equal(seen.length - from, parts + 1);
});
test("an unread part is reported", async () => assert.match(await ask(models, "flaky", { prompt: "find", files: [tmp("big2.txt", "a line of text\n".repeat(400))] }), /1 UNREAD/));

test("split loses nothing and respects the size", () => {
  const body = Array.from({ length: 50 }, (_, i) => `row${i}`).join("\n") + "\n" + "x".repeat(5000);
  const chunks = split(`--- FILE: a ---\n${body}`, 1000);
  assert.ok(chunks.every((c) => c.length <= 1000 && c.startsWith("--- FILE: a ---")));
  assert.equal(chunks.join("").replace(/--- FILE: a ---( \(continued\))?\n/g, "").replace(/\n/g, ""), body.replace(/\n/g, ""));
});
test("refuses files whose names suggest secrets", () => {
  for (const n of [".env", ".env.local", "server.pem", "credentials.json", "id_ed25519"]) assert.throws(() => readFiles([tmp(n, "x")]), /Refused/, n);
  fs.mkdirSync(path.join(dir, ".ssh"));
  assert.throws(() => readFiles([tmp(path.join(".ssh", "config"), "x")]), /Refused/);
  assert.throws(() => readFiles([dir]), /Not a regular file/);
  assert.throws(() => readFiles([tmp("a.bin", "a\0b")]), /Not a text file/);
});
test("one failing member does not lose the others", async () => {
  const r = await council(models, [{ model: "ok", prompt: "hi" }, { model: "broken", prompt: "hi" }, { model: "nobody", prompt: "hi" }]);
  assert.match(r.text, /=== ok ===\necho 2/);
  assert.match(r.text, /=== broken \| FAILED/);
  assert.match(r.text, /Unknown model "nobody"/);
  assert.equal(r.allFailed, false);
});
test("a bad config is refused at start", () => {
  const cfg = (o) => tmp("bad.json", JSON.stringify({ providers: { p: { baseUrl: "http://x/v1", apiKeyEnv: o.key } }, models: o.models }));
  const m = (extra) => ({ provider: "p", id: "i", ...extra });
  assert.throws(() => loadConfig(cfg({ models: { a: m({ fallback: "b" }), b: m({ fallback: "a" }) } }), {}), /loop/);
  assert.throws(() => loadConfig(cfg({ models: { a: m({ fallback: "zz" }) } }), {}), /unknown fallback/);
  assert.throws(() => loadConfig(cfg({ key: "NOPE", models: { a: m() } }), {}), /NOPE is not set/);
});

test("speaks MCP over stdio", async () => {
  const child = spawn(process.execPath, [path.join(__dirname, "..", "server.js"), path.join(dir, "c.json")], { env: { ...process.env, FAKE_KEY: "k1" } });
  const lines = [
    "not json",
    { jsonrpc: "2.0", id: {}, method: "ping" },
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "ping" },
    { jsonrpc: "2.0", id: 3, method: "no/such" },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "no_such" } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "ask_model", arguments: { model: "ok", prompt: "hi" } } },
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "ask_model", arguments: { model: "ok" } } },
  ];
  let out = "";
  child.stdout.on("data", (d) => out += d);
  child.stdin.end(lines.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n") + "\n");
  await new Promise((r) => child.on("close", r));
  const got = new Map(out.trim().split("\n").map((l) => JSON.parse(l)).map((m) => [m.id, m]));
  assert.equal(got.size, 7); // the notification got no answer
  assert.match(out, /-32700/);
  assert.match(out, /-32600/);
  assert.equal(got.get(1).result.protocolVersion, "2024-11-05");
  assert.deepEqual(got.get(2).result, {});
  assert.equal(got.get(3).error.code, -32601);
  assert.equal(got.get(4).error.code, -32602);
  assert.equal(got.get(5).result.content[0].text, "echo 2");
  assert.equal(got.get(6).result.isError, true);
});
