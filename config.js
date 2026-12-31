"use strict";
const fs = require("node:fs");

function loadConfig(file, env = process.env) {
  const cfg = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const models = new Map();
  for (const [name, m] of Object.entries(cfg.models || {})) {
    const p = cfg.providers?.[m.provider];
    if (!p) throw new Error(`Model "${name}": unknown provider "${m.provider}"`);
    if (!m.id) throw new Error(`Model "${name}": "id" is missing`);
    if (m.chunkChars !== undefined && !(m.chunkChars >= 1000)) throw new Error(`Model "${name}": "chunkChars" must be at least 1000`);
    if (!/^https?:$/.test(new URL(p.baseUrl).protocol)) throw new Error(`Provider "${m.provider}": baseUrl must be http or https`);
    if (p.apiKeyEnv && !env[p.apiKeyEnv]) throw new Error(`Provider "${m.provider}": environment variable ${p.apiKeyEnv} is not set`);
    models.set(name, {
      name, id: m.id, fallback: m.fallback, chunkChars: m.chunkChars, extra: m.extra || {},
      url: `${p.baseUrl.replace(/\/+$/, "")}/chat/completions`,
      apiKey: p.apiKeyEnv ? env[p.apiKeyEnv] : "",
      idleMs: m.idleMs || 120000, totalMs: m.totalMs || 900000,
    });
  }
  if (!models.size) throw new Error("The config defines no models");
  for (const m of models.values()) {
    const seen = new Set();
    for (let at = m; at; at = models.get(at.fallback)) {
      if (seen.has(at.name)) throw new Error(`Model "${m.name}": its fallbacks form a loop`);
      seen.add(at.name);
      if (at.fallback && !models.has(at.fallback)) throw new Error(`Model "${at.name}": unknown fallback "${at.fallback}"`);
    }
  }
  return models;
}

module.exports = { loadConfig };
