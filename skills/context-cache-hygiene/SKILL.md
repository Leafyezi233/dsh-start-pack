---
name: context-cache-hygiene
description: "Context and compression"
whenToUse: "200K 水位、billion-context 缓存治理 / context budget"
when_to_use: "200K 水位、billion-context 缓存治理 / context budget"
---

# Context cache hygiene

- Preserve the static system prompt: only `{{model}}` may vary at its declared placeholder. Do not append a checkpoint, live watermark, or side conversation to it.
- Use PTC `run_code` to reduce many independent reads into file names, line numbers, findings and counts. Keep raw source out of the outer transcript.
- At 150K tokens, review context pressure. At 164K, save a structured handoff before using `compress` if the host reports it available. Use `acp_status` to confirm status, `search_context` to find archived detail, and `decompress` only for material that must be reintroduced.
- If billion-context is absent, do not infer that native compaction is permitted. Explicit native fallback is a user setting. Unknown telemetry is not zero usage.
- Check before/after measurements rather than promising a particular cache-hit percentage. Retain evidence and exact paths in the checkpoint.
