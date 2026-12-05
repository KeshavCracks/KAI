# Development

- `public/`: browser app, specialist workflows, curated review notes and food lookup.
- `server/`: loopback static host and optional Groq/Ollama provider adapter.
- `npm test`: dependency-free server and data tests. Provider tests use simulated HTTP responses, not provider accounts or live inference. They cover fixed destinations, secret isolation, bounded evidence payloads, cache, failure and origin rejection.
- Browser regression: with Playwright and Chromium installed, launch the server and run `KAI_APP_URL=http://127.0.0.1:4180/index.html node tests/fitness-review.cjs`. This exercises an illustrated saved workout and checks that no data requests were made.

When updating evidence, verify the primary sources, adjust the coverage fixtures, update the review date only after review, and run the tests. Keep provider and expiry tests deterministic. Source bundles must never include `.env`, live service bindings, signed links, production handoffs, logs, or health data.
