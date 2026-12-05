# KAI Personal AI

An MIT-licensed wellness workspace for Fitness, Nutrition, Sleep, Skincare, and Overall check-ins. This repository is the **single-user local edition**: no signup or hosted account is required.

## Product showcase

[![KAI trailer preview: pick a focus, review a workout, and choose a next step](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/readme-preview.gif)](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/)

**[Watch the full 53-second KAI trailer with sound](https://kai-studios-showcase.opkeshav1310.workers.dev/watch/companion/)**

## Try the hosted demo

**[Open the free KAI demo](https://kai-public-demo.opkeshav1310.workers.dev/sign-in.html?mode=register)**. Sign up with a regular email address and verify it to get started. No CAPTCHA or API key is required; temporary email addresses are blocked. The hosted demo limits chat to four attempts per account per UTC day and also has a shared daily cap.

In the demo, submitted chat text and recent turns are sent to Groq to generate a reply. Saved board records stay in your browser and are not automatically sent to Groq. The hosted demo is separate from the local edition below, which doesn’t require an account.

## Run locally

1. Download or clone this repository and install Node.js 20 or newer.
2. In the project folder, run `npm start`. No dependency install is required.
3. Open **http://127.0.0.1:4180/**.

The five dashboards, local record tools, and built-in references work without a key. Use the same browser profile and URL to keep your saved setup. Daily record storage is optional; clearing browser data removes local records. The server binds to loopback only. Do not expose it as a public service.

## Use your own Groq key

Copy `.env.example` to `.env`, then set:

```dotenv
KAI_AI=groq
GROQ_API_KEY=your-key-here
```

Run:

```sh
node --env-file=.env server/index.mjs
```

This enables direct Groq chat in the workspace. The server retrieves relevant reviewed evidence and provides recent turns from the current chat. Groq receives submitted chat text; the key is only used by the localhost server. **Keep `.env` out of Git and never paste your key into the chat.** As an optional setting, `KAI_GROQ_BOARD_CONTEXT=on` lets Groq use selected confirmed board excerpts; it is off by default and can be switched off again in the app. Attachments, drafts, and raw browser storage are not sent as board context.

For a quick check, open Nutrition chat and say `hi`. For a grounded question, try “What helps keep a consistent sleep schedule?” in Sleep. Models do not edit records; use **Local records** to confirm a change. Groq usage depends on your provider plan. The app is free; this repository does not provide a shared API key. The local Groq chat guard allows 24 attempts per UTC day per process, with a short interval between attempts. It is not a billing guarantee.

### Optional: Ollama for evidence-only assistance

With Ollama listening on loopback, run `ollama pull qwen2.5:3b` and set `KAI_AI=ollama` and `KAI_OLLAMA_MODEL=qwen2.5:3b` in `.env`. This enables evidence explanations, not the direct Groq chat. The model receives selected public notes, not your chat or board records. Run with `KAI_AI=off` to use local tools with no model.

## Notes

KAI is for wellness organization, not diagnosis or treatment. Time in bed is not measured sleep, and portion estimates are not measurements. This edition does not include the hosted demo's account system or credentials. See [security boundaries](SECURITY.md), [test instructions](docs/DEVELOPMENT.md), and [data/artwork attribution](docs/ATTRIBUTION.md).

## License

The application code and original repository artwork are under the [MIT License](LICENSE). Fonts and public reference data are covered separately; see [attribution](docs/ATTRIBUTION.md).
