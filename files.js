"use strict";
const fs = require("node:fs");
const path = require("node:path");

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_CHUNKS = 12;
// Checks names, not contents: a key pasted into notes.txt gets through.
const SECRET = /(^|[\\/])(\.env[^\\/]*|\.npmrc|\.netrc|auth\.json|\.?credentials[^\\/]*|id_(rsa|dsa|ed25519|ecdsa)[^\\/]*|[^\\/]*\.(pem|key|pfx|p12|kdbx))$|[\\/]\.(ssh|aws|gnupg)[\\/]/i;

/** Reads text files into one string with file headers and line numbers. */
function readFiles(files = []) {
  let total = 0;
  return files.map((f) => {
    const real = fs.realpathSync(path.resolve(f)); // a link must not hide the real name
    if (SECRET.test(real) || SECRET.test(path.resolve(f))) throw new Error(`Refused, the name suggests secrets: ${f}`);
    const stat = fs.statSync(real);
    if (!stat.isFile()) throw new Error(`Not a regular file: ${f}`); // reading a pipe would block the server
    total += stat.size;
    if (total > MAX_BYTES) throw new Error("The files are over 3 MB in total");
    const buf = fs.readFileSync(real);
    if (buf.includes(0)) throw new Error(`Not a text file: ${f}`);
    const lines = buf.toString("utf8").split(/\r?\n/).map((l, i) => `${i + 1}: ${l}`);
    return `--- FILE: ${path.basename(f)} ---\n${lines.join("\n")}`;
  }).join("\n\n");
}

/** Splits at line ends into chunks of at most `size` characters; each repeats its file header. */
function split(text, size) {
  const chunks = [];
  let head = "", cur = "";
  for (const raw of text.split("\n")) {
    if (raw.startsWith("--- FILE: ")) head = raw;
    const room = size - head.length - 20;
    // One huge line (minified JSON) has to be cut too.
    for (let i = 0; i === 0 || i < raw.length; i += room) {
      const piece = raw.slice(i, i + room);
      if (cur && cur.length + piece.length + 1 > size) {
        chunks.push(cur);
        cur = piece === head ? "" : `${head} (continued)\n`;
      }
      cur += piece + "\n";
    }
  }
  if (cur.trim()) chunks.push(cur);
  if (chunks.length > MAX_CHUNKS) throw new Error(`The input needs ${chunks.length} chunks, the limit is ${MAX_CHUNKS}. Send a smaller part.`);
  return chunks;
}

module.exports = { readFiles, split };
