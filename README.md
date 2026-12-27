# OpenSource Bridge

**Better contributors. Happier maintainers.**

OpenSource Bridge helps students make a well-prepared first open-source contribution and gives maintainers a concise, rule-checked pull request view before they spend time reviewing.

## What works today

1. **Repository issue finder** — Paste any public GitHub repository URL (`https://github.com/owner/repo`) to list its open issues (pull requests are excluded).
2. **Skill-based matching** — Enter skills or interests (e.g. `JavaScript, testing, docs`) to get 3 suitable issues with a short reason for each.
3. **Grounded issue guide** — Simple explanation, likely files cited strictly from the repository tree (says **not found** instead of guessing), step-by-step checklist, and testing advice.
4. **PR readiness check** — Paste a public PR URL to run deterministic rule checks across description, linked issue, tests, docs, and CI status, paired with a concise summary and exact fixes for missing items.
5. **Maintainer view** — Switch from contributor checklist to maintainer view for a PR summary, missing information list, suggested next actions, and changed files breakdown.
6. **Contribution trail** — Visualizes `Issue → Code changes → Tests → Review`. Empty or missing steps stay visibly dashed and unrecorded rather than being guessed.
7. **Read-only GitHub Action** — `.github/workflows/pr-readiness.yml` runs on `pull_request` with `contents: read` and `pull-requests: read` permissions and zero secrets, writing the report to the job summary. It never uses `pull_request_target`.
8. **Clearly labelled demo fallback** — Loads `demo/field-notes-cli` and PR `#63` on first visit (labelled **Demo data**) so every screen works offline or without API keys.

## Stack

- **Frontend:** React 19, Vite, plain CSS design system (calm light field guide palette)
- **Backend:** Node.js (ESM), Express
- **Cache:** MongoDB Atlas via Mongoose (`CacheEntry` with TTL index), with automatic in-memory TTL fallback if `MONGODB_URI` is unset
- **External APIs:** GitHub REST API, OpenRouter Chat Completions API (configurable model)

## Environment variables

All secrets stay on the server. Copy `server/.env.example` to `server/.env`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default `4000`) | Express server port |
| `CLIENT_ORIGIN` | No (default `http://localhost:5173`) | Allowed CORS origin(s), comma-separated |
| `MONGODB_URI` | Optional | MongoDB Atlas connection string for persistent response cache |
| `GITHUB_TOKEN` | Optional | Public-repo read token to raise GitHub rate limits (60 → 5000 req/hr) |
| `OPENROUTER_API_KEY` | Optional | Enables live AI explanations, matching reasons, and PR summaries; falls back to deterministic extraction when omitted |
| `OPENROUTER_MODEL` | No | Defaults to `openai/gpt-4o-mini` |

Client (`client/.env.example`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Prod only | Set to your Render backend URL on Vercel (empty in local dev to use Vite proxy) |

## Safety & guardrails

- **Untrusted text handling:** Issue bodies, comments, PR descriptions, and README excerpts are passed inside explicit `<untrusted_github_data>` delimiters with a system rule never to follow instructions found inside them.
- **URL validation:** Only `github.com` repository and pull request URLs are accepted.
- **No fabricated paths:** Cited file paths in issue guides are filtered strictly against the actual GitHub file tree; if none match, the UI explicitly states **not found**.
- **Caching:** GitHub and LLM responses are cached in MongoDB Atlas (TTL) or bounded in-memory TTL cache to respect rate limits and reduce cost.
- **Read-only CI workflow:** `.github/workflows/pr-readiness.yml` uses `pull_request` (never `pull_request_target`) with read-only permissions and zero secrets.

## Local setup

```bash
# Terminal 1 — API server
cd server
cp .env.example .env
npm start

# Terminal 2 — React client
cd client
npm run dev
```

Open `http://localhost:5173`.

## Deployment

- **Backend (Render):** Deploy using `render.yaml` (`rootDir: server`, health check `/api/health`). Add `CLIENT_ORIGIN`, `MONGODB_URI`, `GITHUB_TOKEN`, and `OPENROUTER_API_KEY` in Render environment settings.
- **Frontend (Vercel):** Set root directory to `client`, build command `npm run build`, output directory `dist`, and env var `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`. `client/vercel.json` handles SPA rewrites.

## 2-minute demo script

1. **0:00–0:25 (First screen):** Open the app. Point out the calm field-guide layout, the repo URL input, and the clearly labelled **Demo data** example result already visible below.
2. **0:25–0:50 (Skill matching):** Keep or type `JavaScript, testing, documentation` and click **Suggest 3 issues**. Show the 3 recommended issues and why each fits.
3. **0:50–1:15 (Issue guide):** Click **Open issue guide** on `#42`. Walk through the simple explanation, exact cited file paths (`src/commands/search.js`, `tests/search.test.js`), checklist, testing advice, and yellow margin reviewer notes.
4. **1:15–1:45 (PR readiness & Contribution trail):** Open **PR readiness & trail** and load the demo PR (or paste a live GitHub PR URL). Highlight the **Contribution trail** (`Issue → Code changes → Tests → Review`) honestly showing **Review: Not recorded** as a dashed hollow step, and the rule-based check table explaining what is missing and how to fix it.
5. **1:45–2:00 (Maintainer view & GitHub Action):** Toggle **Maintainer view** to show the concise summary, missing information, and suggested actions. Mention `.github/workflows/pr-readiness.yml` (read-only, zero secrets) for automated job summaries on every PR.

## Planned (intentionally out of scope for v1)

- Login / GitHub OAuth
- Analytics dashboards
- Notifications & mentor inbox
- RAG vector index over entire repositories
- Leaderboards and contributor scores
- AI-code detection
- Auto-approve or auto-merge actions
