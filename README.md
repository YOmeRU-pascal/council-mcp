# council-mcp

An [MCP](https://modelcontextprotocol.io) server that lets one AI assistant hand work to several language models at once, compare their answers, and keep going when a quota runs out.

About 300 lines of Node.js, no dependencies, 17 tests against a fake provider.

*Türkçe: Bir yapay zekâ asistanının, işi aynı anda birden çok dil modeline dağıtmasını sağlayan bağımlılıksız MCP sunucusu. Kota dolunca yedek modele geçer, büyük dosyayı parçalara böler, yarım kalan cevabı tam cevap gibi göstermez.*

## Why

This is a clean, provider-neutral rewrite of a private server I use in my own projects, where one model leads, others write, check and argue. The hard part was not sending requests. It was the quiet failures, and those shaped the design:

| What goes wrong | What the server does |
|---|---|
| A stream breaks and half an answer looks complete | Returns an error unless the stream says it finished |
| A model stops sending data without closing the connection | Separate limits for silence and for total time |
| A quota runs out (HTTP 429) | Asks the fallback model and marks the answer `[QUOTA: a -> b]` |
| Any other error | Reports it, never reroutes silently |
| A file is too big for a model | Reads it in parts, two at a time, then merges the notes and says how many parts were unread |
| One member of the council fails | The other answers still arrive |

## Use

Needs Node.js 20 or later and at least one endpoint that speaks the OpenAI chat completions format, local or remote.

```sh
cp council.config.example.json council.config.json   # then edit it
node server.js council.config.json
```

Keys stay in environment variables; the config only names them (`apiKeyEnv`). Add it to an MCP client:

```json
{
  "mcpServers": {
    "council": {
      "command": "node",
      "args": ["/path/to/council-mcp/server.js", "/path/to/council.config.json"],
      "env": { "CLOUD_API_KEY": "..." }
    }
  }
}
```

| Tool | Does |
|---|---|
| `list_models` | Lists the configured models and their fallbacks |
| `ask_model` | Gives one task to one model, with optional `files` |
| `ask_council` | Runs several tasks in parallel |

Model settings: `provider`, `id`, and optionally `fallback`, `chunkChars`, `idleMs`, `totalMs`, `extra` (added to the request body).

## Limits

- **Files you list are sent to the provider.** The guard refuses names that suggest secrets (`.env`, `*.pem`, `id_ed25519` and so on). It does not look inside files, so a key pasted into `notes.txt` gets through.
- Text files only, 3 MB per task, at most 12 parts.
- Merging notes from parts can lose detail. For exact work, send the relevant section.
- Models agreeing with each other is not proof that they are right.

## Tests

```sh
npm test
```

The fake provider reproduces the failures in the table: broken streams, silence, 429, a character split across two packets. The server was also run once against two real models.

## How it was made

Most of this code was written by AI models under my direction. The design comes from using the private version; this rewrite itself is covered by the tests above and has had little real use yet.

MIT licence.
