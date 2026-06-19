---
name: BDCT test runner response format
description: Expected format for session responses sent to PATCH /api/sessions/:id/responses
---

The scoring service (`artifacts/api-server/src/services/scoring.service.ts`) expects this response format:

**PDCA questions:** `{ "M1-1.1-P": "YES" | "NO", "M1-1.1-D": "YES" | "NO", ... }`
- Key: question ID (e.g. `M1-1.1-P`)
- Value: string `"YES"` or `"NO"` (also accepts `true`/`"true"` for YES)
- Weight: each question has a `weight` (P=0.3, D=0.4, C=0.2, A=0.1)

**KPI field:** `{ "M1-1.1-KPI": 75 }` (number 0–100)
- Key: `${indicatorId}-KPI`
- Value: number, normalized 0–100 by `normalizeKPI()` in scoring service

**Scoring formula per indicator:**
- `pdcaScore = sum(weight × YES/NO)` → 0..1
- `kpiScore = normalized KPI value` → 0..100
- `finalScore = pdcaScore × kpiScore` → 0..100

**Maturity levels:** ≤20=L1, ≤40=L2, ≤60=L3, ≤80=L4, >80=L5

**How to apply:** Test runner UI stores `{ questionId: "YES"|"NO" }` and `{ indicatorId+"-KPI": number }` in local state, debounce-saves to API on change.
