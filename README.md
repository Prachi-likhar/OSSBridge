# OpenSource Bridge (OSSBridge)

**GSoC is one use case. Open source is the ecosystem. OSSBridge is the bridge connecting them all.**

OpenSource Bridge is a universal open-source collaboration platform for first-time contributors, students, independent developers, non-profits, and maintainers. Contribution programmes (General Open Source, Google Summer of Code, Outreachy, Hacktoberfest, University programmes, Organisation Mentorship) are optional, configurable pathways rather than limitations.

## What works today

1. **Discover Projects (`POST /api/discover`, `GET /api/pathways`)** — Search public GitHub repositories by keyword, language, topic, difficulty (`beginner` / `intermediate` / `any`), active-maintainer filter, and optional contribution pathway.
2. **Find Contributions (`POST /api/repo`, `POST /api/match`)** — Paste any public GitHub repository URL (`https://github.com/owner/repo`) to list its open issues (pull requests excluded) and match 3 suitable issues to your skills with reasons.
3. **Org Match (`POST /api/org-match`)** — Enter skills and interests to find 3–5 matching GitHub organisations from a seeded list of 15 well-known repos, with matching skills, missing skills, live open beginner issues, and transparent matching rules (no invented stats or programme claims).
4. **Grounded issue guide & "Is this issue still free?" (`POST /api/issue`, `POST /api/issue-availability`)** — Simple explanation, relevant files cited strictly from the repo tree (says **not found** instead of guessing), checklist, testing advice, and an availability check (assignees, linked open PRs, claiming comments) with a copyable draft comment when unsure (never posts to GitHub).
5. **Bridge Guide (`POST /api/guide-chat`)** — Chat & voice assistant on repo and issue pages answering strictly from `README.md`, `CONTRIBUTING.md`, selected issue/comments, and fetched files in English, Hindi, or Hinglish.
6. **PR readiness, Contribution Evidence Graph & Maintainer Workspace (`POST /api/pr`)** — Paste a PR URL to run 5 configurable rule checks (description, linked issue, tests, docs, CI status), view the evidence graph (`Issue → Commits → Code changes → Tests → Pull Request → Review`), missing items + fixes, and maintainer suggested actions.
7. **Per-repository configurable rules (`GET/PUT /api/repo-config`)** — Maintainers can customize minimum PR description length, linked issue, test, and doc requirements independently per repository (MongoDB Atlas with in-memory fallback).
8. **Reusable read-only GitHub Action** — `.github/workflows/pr-readiness.yml` runs on `pull_request` with `contents: read` and `pull-requests: read` and zero secrets, writing the report to the job summary. Never uses `pull_request_target` and never auto-approves, rejects, or merges.
9. **Clearly labelled demo fallback** — Loads `demo/field-notes-cli` and PR `#63` (labelled **Demo data**) so every screen works offline or without API keys.

## Installing the GitHub Action in any repository

Copy `.github/workflows/pr-readiness.yml` into your repository at `.github/workflows/pr-readiness.yml`. It requires:
- **No secrets**
- **No dashboard connection**
- **Read-only permissions** (`contents: read`, `pull-requests: read`)
- Triggers safely on `pull_request` (never `pull_request_target`)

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
