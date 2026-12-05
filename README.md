# KAI Personal AI

**An open-source, Grok-style personal AI companion for fitness, food, skincare, and sleep.**

[![Animated KAI demo: choose a focus, review a saved workout, and get a suggested next step](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/readme-preview.gif)](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/)

**[Watch the full 53-second trailer with sound](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/) · [Explore the hosted showcase](https://kai-studios-showcase.opkeshav1310.workers.dev/)**

KAI helps you decide what to do next. Start with the coordinator, choose a focus, and jump to a specialist. For example, after you log a workout, ask **“Was my last workout enough?”** KAI can review the sets you recorded, explain what they do and don’t tell you, and suggest what to track in your next session.

“Grok-style” describes the conversational experience. KAI is independent of xAI, does not run Grok, and can optionally use **Groq** or **Ollama** for answers based on reviewed evidence.

The hosted site is public to explore. Hosted account creation is **not open yet**. This repository is the separate **single-user local edition**, with no sign-up required.

## Quickstart (no key)

Install [Node.js](https://nodejs.org/) 20 or newer, then run:

```sh
git clone https://github.com/KeshavCracks/kai-personal-ai.git
cd kai-personal-ai
npm start
```

Open **http://127.0.0.1:4180/**. No `npm install`, account, model download, or API key required. Local data belongs to this browser profile and origin; keep using the same URL and port. Clearing site data removes local records.

| Area | Try this |
| --- | --- |
| Overall | Choose a focus and opt in to the specialist summaries you want to see. |
| Fitness | Record `2 sets of chest fly and 2 sets of bicep curls`, save the workout, then ask for a review and a next step. |
| Nutrition | Ask `Protein in 150 g cooked rajma?` for a USDA reference estimate, or build a reviewable meal draft. |
| Skincare | Build a simple routine around products you already own. |
| Sleep & Recovery | Plan a wind-down and compare manual check-ins. Time in bed is not measured sleep. |

## Optional model assistance

The same reviewed-evidence assistant can use **Groq** (a hosted inference provider, not xAI’s Grok) or a **local Ollama model**. KAI does not ship its own trained base model. It supplies the companion workflow, topic selection, reviewed notes, and links to sources. Models never write to logs.

### Groq — use your own server-side key

Copy `.env.example` to `.env` and set the following. Don’t send or commit the file.

```dotenv
KAI_AI=groq
GROQ_API_KEY=your-key-here
```

```sh
node --env-file=.env server/index.mjs
```

This selects `openai/gpt-oss-20b` on Groq. Check your account’s limits and pricing. KAI defaults to 12 uncached model attempts per UTC day and one every four seconds, **per running process**. The local counters and cache reset on restart; they are not a billing guarantee.

### Ollama — run a model locally, no Groq account

Install [Ollama](https://ollama.com/), start its local service on `127.0.0.1:11434`, then download a model. The first download requires internet access and disk space. Speed and answer quality depend on the model and your machine.

```sh
ollama pull qwen2.5:3b
```

Set this in `.env`, then run the same `node --env-file=.env server/index.mjs` command:

```dotenv
KAI_AI=ollama
KAI_OLLAMA_MODEL=qwen2.5:3b
```

If either provider is unavailable, hits a limit, or returns an answer KAI rejects, the app shows reviewed notes with source links when available. To disable model assistance, run `npm start` with no provider variables (or set `KAI_AI=off`).

## Data and scope

- This edition sends **only selected public evidence** to the optional model, not typed chat, raw health logs, photos, or account details. The browser sends topic IDs to the local server; it selects the notes. Groq receives those notes over the network. Ollama receives them at the loopback address.
- Workout feedback and food calculations run locally. KAI is a wellness tool, not a diagnostic or treatment service. Food values are reference estimates rather than measurements of your meal. Reviewed notes age out rather than silently passing old evidence to the model.
- No hosted login, cloud sync, or live health-device connectors in this edition. Don’t expose the loopback server to the internet or treat it as a multi-user deployment.
- See [data and artwork attribution](docs/ATTRIBUTION.md), [security boundaries](SECURITY.md), and [testing and development](docs/DEVELOPMENT.md).

## License

The application code and original repo artwork are available under the [MIT License](LICENSE). Fonts, public reference data, linked sources, and the hosted video are covered separately; see [attribution](docs/ATTRIBUTION.md).
