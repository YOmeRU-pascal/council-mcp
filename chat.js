"use strict";

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** One streamed chat request. Throws rather than return half an answer. */
async function complete(model, messages) {
  const ctl = new AbortController();
  const stop = (why) => ctl.abort(new Error(`[${model.name}] timed out: ${why}`));
  const total = setTimeout(() => stop(`${model.totalMs / 1000}s in total`), model.totalMs);
  let idle;
  const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop(`no data for ${model.idleMs / 1000}s`), model.idleMs); };
  alive();
  try {
    const res = await fetch(model.url, {
      method: "POST",
      signal: ctl.signal,
      headers: { "Content-Type": "application/json", ...(model.apiKey && { Authorization: `Bearer ${model.apiKey}` }) },
      body: JSON.stringify({ ...model.extra, model: model.id, messages, stream: true }),
    });
    if (res.status === 429) { // do not wait for the body, the fallback is waiting
      ctl.abort();
      throw new HttpError(429, `[${model.name}] HTTP 429: quota or rate limit`);
    }
    if (!res.ok) throw new HttpError(res.status, `[${model.name}] HTTP ${res.status}: ${(await res.text()).replace(/\s+/g, " ").slice(0, 300)}`);

    let text = "", reason = "", done = false, closed = false, buf = "";
    const decoder = new TextDecoder(); // keeps a character that is split across two packets whole
    if (!/event-stream/i.test(res.headers.get("content-type") || "")) { // some servers ignore stream: true
      for await (const part of res.body) { alive(); buf += decoder.decode(part, { stream: true }); }
      const choice = JSON.parse(buf).choices?.[0];
      text = choice?.message?.content || "";
      reason = choice?.finish_reason;
      done = true;
    } else {
      const onLine = (line) => {
        if (closed || !line.startsWith("data:")) return;
        const data = line.slice(5).trim();
        if (data === "[DONE]") { done = closed = true; return; }
        let j;
        try { j = JSON.parse(data); } catch { throw new Error(`[${model.name}] unreadable data in the stream`); }
        if (j.error) throw new Error(`[${model.name}] ${JSON.stringify(j.error).slice(0, 300)}`);
        const choice = j.choices?.[0];
        text += choice?.delta?.content || "";
        if (choice?.finish_reason) { reason = choice.finish_reason; done = true; }
      };
      for await (const part of res.body) {
        alive();
        buf += decoder.decode(part, { stream: true });
        const lines = buf.split(/\r?\n/);
        buf = lines.pop();
        lines.forEach(onLine);
        if (closed) break; // some servers keep the connection open after the end
      }
      if (!closed) onLine(buf.trim());
    }
    if (!done) throw new Error(`[${model.name}] the stream ended before the answer did`);
    if (!text.trim()) throw new Error(`[${model.name}] empty answer`);
    return reason === "length" ? `${text}\n[WARNING: cut off at the length limit]` : text;
  } catch (e) {
    throw ctl.signal.aborted && !(e instanceof HttpError) ? ctl.signal.reason : e;
  } finally {
    clearTimeout(total);
    clearTimeout(idle);
  }
}

module.exports = { complete, HttpError };
