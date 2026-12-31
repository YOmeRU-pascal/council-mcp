"use strict";
const { complete, HttpError } = require("./chat");
const { readFiles, split } = require("./files");

async function askOne(model, { prompt, system, files }) {
  const ask = (content) => complete(model, [...(system ? [{ role: "system", content: system }] : []), { role: "user", content }]);
  const text = readFiles(files);
  if (!text) return ask(prompt);
  if (!model.chunkChars || text.length <= model.chunkChars) return ask(`${prompt}\n\n${text}`);

  const chunks = split(text, model.chunkChars);
  const notes = [];
  let failed = 0;
  for (let i = 0; i < chunks.length; i += 2) { // two at a time, so one big file does not flood a provider
    notes.push(...await Promise.all(chunks.slice(i, i + 2).map((c, k) => {
      const no = `${i + k + 1}/${chunks.length}`;
      return ask(`Task:\n${prompt}\n\nThe input is split; this is PART ${no}. List only the findings the task needs, with line numbers. If there are none, say "none".\n\n${c}`)
        .then((t) => `## PART ${no}\n${t}`, (e) => {
          if (e instanceof HttpError && e.status === 429) throw e; // let the fallback model take the whole task
          failed++;
          return `## PART ${no}\n[UNREAD: ${e.message}]`;
        });
    })));
  }
  if (failed === chunks.length) throw new Error(`[${model.name}] could not read any part. ${notes[0]}`);
  const answer = await ask(`${prompt}\n\nBelow are notes taken from each part of the input. Finish the task from them, and do not invent what they do not say.\n\n${notes.join("\n\n")}`);
  return `[read in ${chunks.length} parts${failed ? `, ${failed} UNREAD` : ""}]\n${answer}`;
}

/** Asks a model; when its quota is spent (429), asks its fallback and says so. Other errors are not hidden. */
async function ask(models, name, job) {
  const model = models.get(name);
  if (!model) throw new Error(`Unknown model "${name}". Known: ${[...models.keys()].join(", ")}`);
  try {
    return await askOne(model, job);
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 429 || !model.fallback) throw e;
    return `[QUOTA: ${name} -> ${model.fallback}]\n${await ask(models, model.fallback, job)}`;
  }
}

/** Runs every task at once. One failure does not lose the other answers. */
async function council(models, tasks) {
  const answers = await Promise.allSettled(tasks.map((t) => ask(models, t.model, t)));
  return {
    text: answers.map((a, i) => `=== ${tasks[i].model}${a.status === "rejected" ? " | FAILED" : ""} ===\n${a.status === "fulfilled" ? a.value : a.reason.message}`).join("\n\n"),
    allFailed: answers.every((a) => a.status === "rejected"),
  };
}

module.exports = { ask, council };
