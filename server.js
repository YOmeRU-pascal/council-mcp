#!/usr/bin/env node
"use strict";
const readline = require("node:readline");
const { loadConfig } = require("./config");
const { ask, council } = require("./council");

const VERSIONS = ["2025-06-18", "2024-11-05"];
const job = {
  model: { type: "string", description: "A name from list_models" },
  prompt: { type: "string" },
  system: { type: "string" },
  files: { type: "array", items: { type: "string" }, description: "Paths of text files the server reads and adds to the prompt" },
};
const TOOLS = [
  { name: "list_models", description: "Lists the configured models and their fallbacks.", inputSchema: { type: "object", properties: {} } },
  { name: "ask_model", description: "Gives one task to one model.", inputSchema: { type: "object", properties: job, required: ["model", "prompt"] } },
  {
    name: "ask_council", description: "Gives tasks to several models at the same time and returns every answer.",
    inputSchema: { type: "object", properties: { tasks: { type: "array", minItems: 1, items: { type: "object", properties: job, required: ["model", "prompt"] } } }, required: ["tasks"] },
  },
].map((t) => ({ ...t, annotations: { readOnlyHint: true } }));

function checkJob(j) {
  if (typeof j?.model !== "string" || typeof j.prompt !== "string" || !j.prompt.trim()) throw new Error('Each task needs a "model" and a "prompt"');
  if (j.system !== undefined && typeof j.system !== "string") throw new Error('"system" must be text');
  if (j.files !== undefined && !(Array.isArray(j.files) && j.files.every((f) => typeof f === "string"))) throw new Error('"files" must be a list of paths');
  return j;
}

async function callTool(models, name, args = {}) {
  const reply = (text, isError = false) => ({ content: [{ type: "text", text }], isError });
  try {
    if (name === "list_models") return reply([...models.values()].map((m) => `${m.name} (${m.id})${m.fallback ? `, falls back to ${m.fallback}` : ""}`).join("\n"));
    if (name === "ask_model") return reply(await ask(models, checkJob(args).model, args));
    if (name === "ask_council") {
      if (!Array.isArray(args.tasks) || !args.tasks.length) throw new Error('"tasks" must be a non-empty list');
      const r = await council(models, args.tasks.map(checkJob));
      return reply(r.text, r.allFailed);
    }
  } catch (e) {
    return reply(e.message, true);
  }
}

async function handle(models, msg) {
  switch (msg.method) {
    case "initialize": {
      const asked = msg.params?.protocolVersion;
      return { result: { protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "council-mcp", version: "1.0.0" } } };
    }
    case "ping": return { result: {} };
    case "tools/list": return { result: { tools: TOOLS } };
    case "tools/call":
      if (!TOOLS.some((t) => t.name === msg.params?.name)) return { error: { code: -32602, message: `Unknown tool: ${msg.params?.name}` } };
      return { result: await callTool(models, msg.params.name, msg.params?.arguments) };
    default: return { error: { code: -32601, message: `Method not found: ${msg.method}` } };
  }
}

function serve(models, input = process.stdin, output = process.stdout) {
  const send = (o) => output.write(JSON.stringify({ jsonrpc: "2.0", ...o }) + "\n");
  readline.createInterface({ input, terminal: false }).on("line", async (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: "Parse error" } }); }
    if (msg === null || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string" || !["undefined", "string", "number"].includes(typeof msg.id)) return send({ id: null, error: { code: -32600, message: "Invalid request" } });
    if (msg.id === undefined) return; // a notification gets no answer
    send({ id: msg.id, ...await handle(models, msg) });
  });
}

if (require.main === module) {
  try {
    serve(loadConfig(process.argv[2] || process.env.COUNCIL_CONFIG || "council.config.json"));
  } catch (e) {
    console.error(`council-mcp: ${e.message}`); // stdout carries only the protocol
    process.exit(1);
  }
}

module.exports = { serve, handle };
