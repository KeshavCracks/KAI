# Security and privacy

The public repo is single-user and local. The server binds only to 127.0.0.1 and checks Host and Origin before accepting model requests. Do not reverse-proxy it or share a browser profile containing health data. Browser storage is not a medical-record vault. To report a potential issue please use GitHub private vulnerability reporting if enabled; do not post real health records, tokens or API keys in Issues.

The server accepts reviewed topic IDs, not raw prompts. It bounds requests and completions; the model has no tools or write access. No telemetry or hosted backend is required. Output filtering is a guardrail, not proof of accuracy. The hosted workspace is a separate deployment and its private services are not required or included here.
