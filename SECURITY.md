# Security and privacy

This repository provides a single-user application bound to `127.0.0.1`. Do not make the local server public. The server restricts model POSTs to its own origin, serves only allowlisted browser files, and never serves `.env`, repository files, or server source. No provider is used by default.

- Groq requires your own key in the local server environment. Do not commit `.env`, tokens, or private logs. Never enter a key in chat.
- When Groq is enabled, submitted text and bounded chat excerpts are sent to Groq with relevant public evidence. Optional board excerpts are off by default. Do not submit information you do not want processed by a third-party provider. This repository does not control provider retention.
- Ollama evidence-only assistance uses a fixed local loopback endpoint. Model answers do not create or edit records. When the model is off, boards and logs can be managed without inference requests.
- The open-source version contains no hosted auth deployment. Usage limits are per process and are not an access-control system for a public service. Browser storage is not a vault on a shared computer.

Report security bugs privately through the repository's security reporting feature when available. Do not post credentials or personal records in an issue.
