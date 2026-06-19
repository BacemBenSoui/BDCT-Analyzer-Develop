---
name: BDCT AI service JSON parsing
description: Claude responses may include markdown fences or truncated JSON; must clean and validate before JSON.parse
---

The AI service at `artifacts/api-server/src/services/ai.service.ts` calls Claude for recommendations.

**Problem:** Claude occasionally returns JSON wrapped in ```json ... ``` fences, or the JSON gets truncated at `max_tokens`, causing `JSON.parse` to throw `SyntaxError: Unterminated string`.

**Fix applied:**
1. `extractJson(text)` function: strips markdown fences, then finds `{...}` by first `{` and last `}`.
2. Reduced prompt length (shorter system + user prompts with 80-char item constraint).
3. `max_tokens: 800` (was 1000 — shorter prompts allow smaller max needed).
4. Validate `priority` field against `["HIGH","MEDIUM","LOW"]` after parsing.
5. Fallback returns a useful default recommendation if any error occurs.

**Model:** Use `claude-sonnet-4-5` (not `claude-sonnet-4-6` which doesn't exist in the proxy).

**How to apply:** Any time the AI service changes or a new endpoint is added, use `extractJson()` before `JSON.parse()` and always provide a complete fallback.
