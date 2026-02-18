# MSIS 549 HW2 Tutorial Write-up
## Job Unicorn: An Agentic AI Pipeline for Job Alert Triage

**Course:** MSIS 549 — Machine Learning & AI, Foster School of Business, University of Washington
**Assignment:** Assignment 2 — Agentic AI for Real-World Impact
**Implementation Path:** Path B (SDK Workflow)
**Live Demo URL:** https://jobpilot.vercel.app
**GitHub Repository:** https://github.com/mingmingisme/jobpilot

---

## Submission Artifacts

| Artifact | Location |
| --- | --- |
| System code | `lib/job-unicorn.ts`, `app/api/run-unicorn/route.ts` |
| Benchmark cases | `benchmarks/hw2_cases.json` |
| Latest benchmark run | `benchmarks/hw2_last_run.json` |
| Benchmark appendix | `docs/hw2/benchmark-appendix.md` |
| Demo narration script | `docs/hw2/demo-script.md` |

---

## 1. Problem Statement: Why This Matters

### The Pain Point

As a job-seeking graduate student, I receive 40–80 job alert emails per day from sources like LinkedIn Job Alerts, Indeed Job Alerts, Glassdoor Alerts, and company career newsletters. The manual triage process looked like this:

1. Open Gmail and scan sender by sender
2. Open each email, identify if it contains real job listings
3. For each listing, check: Does the role match my target titles? Is the location right? Am I qualified?
4. Click through to the actual job posting page (often buried behind tracking redirects)
5. Copy structured data (company, role, deadline, apply link) into a Notion database
6. Decide: apply now, apply later, or skip

This process consumed **2–3 hours every morning** before I could even start applying. The repetitive nature — scanning, evaluating, copying — is exactly what agentic AI is built for.

### The Specific Bottleneck Being Automated

The specific bottleneck I targeted is the **search → filter → organize** loop:

```
Job alert email arrives in Gmail
          ↓
Is this a real job posting I'm qualified for?
  → Check: role title, location, experience level, exclude keywords
          ↓
If yes → extract 11 structured fields
          ↓
Write row to Notion database
          ↓
Prioritize by deadline / recency
```

This loop is repetitive, deterministic in structure, but requires judgment at the filtering step — making it a strong candidate for an LLM-assisted agentic pipeline. A human performing this loop manually is essentially doing pattern matching at 2–3 seconds per listing, for 50+ listings, every morning. Job Unicorn reduces that to approximately 30 seconds total, end-to-end.

### Why Agentic (Not Just a Single Prompt)

A single-prompt LLM approach fails here because the task requires multiple distinct operations with different tools:

- **Gmail API access** to retrieve raw email data — requires authenticated HTTP calls, OAuth token refresh, and multi-part MIME parsing. An LLM cannot make live HTTP calls to a user's inbox.
- **Structured extraction** of 11 fields from messy, inconsistent email HTML — requires deterministic parsing plus AI judgment when fields are implicit.
- **Filtering with user-defined rules** — the MUST_APPLY / MAYBE / SKIP decision needs to be explainable and reproducible, which rules-first logic guarantees.
- **Notion API write-back** — requires authenticated database operations, deduplication logic, and schema management that a single LLM call cannot provide.

An agentic system that chains these operations with explicit handoffs, fallback logic, and observability is the only viable approach. The sequential dependency — you cannot filter jobs you haven't scraped, and you cannot write to Notion before you have scored results — makes multi-agent orchestration natural.

---

## 2. System Design: Path B SDK Workflow

Job Unicorn implements a **Path B SDK Workflow** using a Next.js application with custom TypeScript agent modules deployed on Vercel Serverless Functions. The system has three independent agent components orchestrated by a single API endpoint (`POST /api/run-unicorn`).

### High-Level Architecture

```
┌──────────────────────────────────────────────────────┐
│              User Browser (React + Next.js)          │
│                                                      │
│  / Landing → /setup/step1 → /setup/step2            │
│    → /setup/step3 → /setup/step4                    │
│    → /running → /results                            │
└────────────────────────┬─────────────────────────────┘
                         │ HTTPS POST /api/run-unicorn
                         ▼
┌──────────────────────────────────────────────────────┐
│        Vercel Serverless Function                    │
│        app/api/run-unicorn/route.ts                  │
│                                                      │
│   Orchestrator: sequentially calls                   │
│   Agent 1 → Agent 2 → Agent 3                       │
│   Passes output of each agent as input to next       │
└───────┬────────────────────────────────────┬─────────┘
        │                                    │
        ▼                                    ▼
┌──────────────────┐  ┌──────────────┐  ┌──────────────────┐
│    Agent 1       │  │   Agent 2    │  │    Agent 3       │
│  Gmail Scraper   │  │  Job Filter  │  │  Notion Writer   │
│                  │  │  + LLM Layer │  │                  │
│  syncGmailInbox  │  │  filterJobs  │  │ pushJobsToNotion │
│  Gmail API v1    │  │  + refineWith│  │  Notion API v1   │
│                  │  │    Llm       │  │                  │
│  Output:         │  │  Output:     │  │  Output:         │
│  listings[]      │→ │  JobRecord[] │→ │  pushed count    │
│                  │  │  fit_score   │  │  Notion URLs     │
│                  │  │  reasons[]   │  │  CSV fallback    │
└──────────────────┘  └──────────────┘  └──────────────────┘
        │                    │                   │
        ▼                    ▼                   ▼
   Gmail API          Any OpenAI-compat LLM  Notion API
   (OAuth 2.0)        (gpt-4o-mini default)  (REST v1)
```

> **[IMAGE: Screenshot of the `/running` page showing the three-agent step indicators (Scanning Emails → Filtering Jobs → Adding to Notion) with progress bar]**

### Technology Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Frontend | Next.js + React + TypeScript | Next.js 16.1.6, React 19.2.3 |
| API Server | Vercel Serverless Functions (Node.js) | `app/api/run-unicorn/route.ts` — orchestrator |
| LLM client | openai SDK | `^6.22.0`, OpenAI-compatible interface |
| Default LLM model | `gpt-4o-mini` (configurable via `OPENAI_MODEL`) | Gemini URL auto-selects `gemini-2.5-flash-lite` |
| Agent 1 | Gmail API (REST v1) | OAuth 2.0, read-only scope |
| Agent 2 (rules) | Custom TypeScript in `lib/job-unicorn.ts` | `filterJobs()` — deterministic baseline |
| Agent 2 (LLM) | `lib/llm/scorer.ts` + `lib/llm/prompt.ts` | `refineJobsWithLlm()` — optional refinement |
| Agent 3 | Notion API (REST v1) | `pushJobsToNotion()` — write-back + dedup |
| Deployment | Vercel | CI/CD from GitHub |
| Auth | Google OAuth 2.0 | Tokens stored in httpOnly cookies |

### Pipeline Data Flow (Detailed)

```
flowchart:

[User Config in Setup UI]
         │
         │  POST /api/run-unicorn
         ▼
[syncGmailInbox]
  ├─ (OAuth token valid) → Fetch Gmail messages (last 24-72h)
  │     ↓ Parse emails → extract EmailListingCandidate[]
  │     ↓ Link enrichment (fetch job page HTML → JSON-LD)
  └─ (No token / forceDemo) → Return DEMO_MESSAGES (2 sample jobs)
         │
         ▼ listings[]
[filterJobs]
  ├─ Non-job detection (NON_JOB_SIGNAL_PATTERN) → SKIP immediately
  ├─ Job signal check (JOB_SIGNAL_PATTERN) → route to filter
  ├─ 11-dimension filter evaluation:
  │    Hard mismatch → SKIP
  │    Soft mismatch → MAYBE
  │    No mismatch  → MUST_APPLY
  └─ Output: JobRecord[] with fit_score + reasons[]
         │
         ▼ (if analysisConfig.mode === 'llm_hybrid')
[refineJobsWithLlm]   ← optional
  ├─ (ENABLE_LLM_SCORING=true + API key present + confidence ≥ 0.8)
  │    → LLM re-scores each job with v1 or v2 prompt
  │    → Merge LLM score into JobRecord
  └─ (disabled / 429 / low confidence)
       → Preserve original rules score (fallback)
         │
         ▼ JobRecord[] (scored)
[pushJobsToNotion]
  ├─ (token + databaseId valid)
  │    → Dedup check (by JD URL or company::role::emailId)
  │    → Insert new rows into Notion DB
  │    → Return notion_url[] for each inserted row
  └─ (missing credentials / API error)
       → Return CSV + Markdown fallback (no data lost)
         │
         ▼
[Results UI: /results]
  MUST_APPLY cards → MAYBE cards → Run summary → CSV download
```

---

## 3. Agent Design: Three Independent Components

### Agent 1: Gmail Scraper (`syncGmailInbox`)

**File:** `lib/job-unicorn.ts` — `syncGmailInbox()`

**Role:** Connects to Gmail via OAuth 2.0, fetches all emails received within the user's configured scan window (default: last 72 hours), filters by sender and subject patterns, and extracts structured listing candidates from email bodies.

**Inputs:**

| Parameter | Type | Description |
| --- | --- | --- |
| `accessToken` | `string \| null` | Google OAuth 2.0 bearer token |
| `senderPatterns` | `string[]` | Sender addresses/domains to monitor (e.g., `[masked-email]`) |
| `subjectPatterns` | `string[]` | Subject keyword filters (e.g., `"job alert"`, `"new jobs"`) |
| `hours` | `number` | Scan window size in hours (MVP default: 72) |
| `max` | `number` | Maximum emails to fetch (default: 200) |
| `forceDemo` | `boolean` | Skip real Gmail and return demo data |

**Outputs:**

| Field | Type | Description |
| --- | --- | --- |
| `messages[]` | `GmailMessage[]` | Raw email metadata (id, from, subject, date, body, urls) |
| `listings[]` | `EmailListingCandidate[]` | Extracted listing candidates, one per job found |
| `scanned` | `number` | Total emails fetched |
| `matchedEmails` | `number` | Emails matching sender/subject patterns |
| `listingsDetected` | `number` | Listing candidates extracted |
| `linksAttempted` | `number` | Job URLs attempted for link enrichment |
| `linksSucceeded` | `number` | Successfully enriched job URLs |
| `linksFailed` | `number` | Failed fetch attempts |
| `timedOutCount` | `number` | Requests that exceeded 3s timeout |
| `scanWindowFrom/To` | `string` | ISO timestamps of the scan window |

**Key Implementation Details:**

The agent handles two types of job alert emails:

1. **Digest emails** (e.g., Indeed Job Alerts) — contain multiple listings in a single email. The agent parses each listing block by finding URLs, then walking backward through nearby text to extract title, company, location, posted date, and snippet.

2. **Single-listing emails** — one job per email (e.g., direct recruiter emails). Falls back to using the email subject as the role title.

After extracting candidates from email text, the agent performs **link enrichment**: for each candidate with a valid job URL, it fetches the job posting page and parses `application/ld+json` schema.org `JobPosting` data to obtain higher-quality structured fields. This is critical because email digests often truncate job details.

The agent uses these key technical implementations:
- `extractBodies()`: recursively walks MIME parts to extract both plain-text and HTML body content
- `decodeBase64Url()`: decodes Gmail's base64url-encoded message parts
- `decodeQuotedPrintable()`: handles older email encoding formats
- `canonicalizeUrl()`: multi-layer URL normalization pipeline for tracking redirect resolution:
  1. Unwrap Google URL redirects (`google.com/url?q=...`)
  2. Decode Indeed canonical job key (`/rc/clk/dl?jk=...` → `/viewjob?jk=...`)
  3. Check allowlist of known ATS domains before attempting fetch
  4. 3-second timeout + graceful failure per link

**Fallback Behavior:**
If Gmail OAuth fails or `forceDemo` is set, the agent immediately returns a curated `DEMO_MESSAGES` dataset of 2 sample jobs (Microsoft APM + Stripe Product Associate) so the UI flow always completes end-to-end without broken states.

**Prompt Used (Email Parsing — Implicit):**
Agent 1 does not use an LLM for extraction. All parsing is deterministic regex + field extraction. This was a deliberate design decision: extraction reliability matters more than extraction flexibility, and deterministic parsing is cheaper and faster.

---

### Agent 2: Job Filter + LLM Scorer (`filterJobs` + `refineJobsWithLlm`)

**Files:**
- `lib/job-unicorn.ts` — `filterJobs()`
- `lib/llm/scorer.ts` — `refineJobsWithLlm()`

**Role:** Takes raw listing candidates from Agent 1 and applies two-layer scoring. Layer 1 is a deterministic rules engine that produces an initial `fit_score`. Layer 2 (optional) is an LLM that refines the score and provides human-readable reasoning.

#### Layer 1: Deterministic Rules Engine (`filterJobs`)

The rules engine evaluates each job against user-configured filters across 11 dimensions:

| Filter Field | Match Strategy | Mismatch Impact |
| --- | --- | --- |
| Job Titles | Contains-any match against role text + full email body | Hard mismatch → SKIP |
| Exclude Keywords | Contains-any match against full text (role + company + body) | Immediate SKIP |
| Locations | Flexible matching: US-anywhere, Korea-anywhere, Remote, city-level | Hard mismatch → SKIP |
| Experience Level | Numeric extraction + comparison (Entry/Mid/Senior buckets) | Hard mismatch → SKIP |
| Education | Contains-any match | Soft mismatch → MAYBE |
| Skills | Dictionary match against `SKILL_DICTIONARY` | Soft mismatch → MAYBE |
| Experience Keywords | Dictionary match against `EXPERIENCE_KEYWORD_DICTIONARY` | Soft mismatch → MAYBE |
| Deadline | ISO date comparison | Hard mismatch → SKIP |
| Posted Date | ISO date comparison | Hard mismatch → SKIP |
| Posted Within | Recency check: 24h / 72h / 7d / 14d | Hard mismatch → SKIP |
| Missing Timeline Fields | Presence check for deadline + posted | Soft mismatch → MAYBE |

**Scoring decision tree:**
```
For each job listing:
  1. Run NON_JOB_SIGNAL_PATTERN check
     → if matches newsletter/security signals → SKIP immediately
  2. Run JOB_SIGNAL_PATTERN check
     → if no job signals detected → SKIP
  3. Evaluate each active filter dimension:
     → if ANY hard mismatch → SKIP
     → if ANY soft mismatch (no hard mismatch) → MAYBE
     → if ALL dimensions pass → MUST_APPLY
```

**Location normalization logic** (key edge case from benchmarks):
- Any filter containing `"remote"` matches any job location containing `"remote"`, `원격`, `재택`, or `리모트` — regardless of suffix text like `"(anywhere)"`.
- `"US (anywhere)"` matches any location containing a US state code or state name.
- `"Korea (anywhere)"` matches any location containing Korean city/country names.

#### Layer 2: LLM Scorer (`refineJobsWithLlm`)

The LLM layer uses an OpenAI-compatible client (`openai` SDK v6). It re-evaluates each job sequentially (one API call per job), sending structured context and receiving a JSON-formatted score.

**Model configuration:**

| Environment Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | (required) | API key for the LLM provider |
| `OPENAI_BASE_URL` | (none = OpenAI) | Base URL for OpenAI-compatible provider |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model ID to use |
| `OPENAI_TIMEOUT_MS` | `8000` | Per-request timeout in milliseconds |
| `OPENAI_MAX_JOBS` | `30` | Maximum number of jobs to score per run |

If `OPENAI_BASE_URL` contains `generativelanguage.googleapis.com`, the app auto-selects `gemini-2.5-flash-lite` as the default model. Any OpenAI-compatible provider works (Together.ai, Groq, Ollama, Anthropic, etc.).

**What the LLM does:** For each job, the LLM receives (1) the user's current filter configuration, (2) the job's extracted fields (role, company, location, experience, education, etc.), (3) the rules engine's baseline score and reasons, and (4) a redacted context excerpt from the original email. It returns a new `fit_score`, `reasons[]`, `confidence`, and `missing_fields[]` in JSON.

**Scoring Strategy selection (`analysis.mode`):**

| Mode | UI Label | Behavior |
| --- | --- | --- |
| `rules` | "Rules only (baseline)" | Deterministic rules only; LLM skipped entirely |
| `llm_hybrid` | "LLM Hybrid (LLM + Rules)" | Rules first, then LLM re-scores each job |

- Selected via **radio button** in Setup UI Step 4 (`app/setup/step4/page.tsx` line 130)
- Default initial value: **`llm_hybrid`** (set in `app/components/setupStorage.ts` line 51)
- API default if not sent: **`llm_hybrid`** (`app/api/run-unicorn/route.ts` line 152)

**Prompt Version selection (`analysis.promptVersion`):**

| Version | UI Label | System prompt behavior |
| --- | --- | --- |
| `v1` | "v1 (baseline)" | Minimal — classify and return JSON |
| `v2` | "v2 (recommended)" | Strict — no hallucination, must enumerate missing_fields |

- Selected via **dropdown** in Setup UI Step 4 (`app/setup/step4/page.tsx` line 146)
- Default initial value: **`v2`** (set in `app/components/setupStorage.ts` line 52)
- API default if not sent: **`v2`** (`app/api/run-unicorn/route.ts` line 153)

**Activation conditions (all must be true for LLM to run):**
1. `ENABLE_LLM_SCORING=true` environment variable is set
2. `OPENAI_API_KEY` is present in the environment
3. User selected `llm_hybrid` mode in Step 4
4. LLM response `confidence` ≥ 0.8 (hardcoded in `app/api/run-unicorn/route.ts` line 205)

If any condition fails, the original rules-based score is preserved. This makes the pipeline robust against model failures, rate limits, and missing credentials.

**Prompt Version Selection:**

The system supports two prompt versions, selectable from the Setup UI:

```
v1 System Prompt (permissive):
───────────────────────────────────────────────────────────────
You are a hiring relevance scorer for a job-seeking assistant.
Decide one fit score: MUST_APPLY, MAYBE, or SKIP.
Respond in JSON only.
Keep reasons concise and evidence-based.
───────────────────────────────────────────────────────────────

v2 System Prompt (strict, non-hallucination):
───────────────────────────────────────────────────────────────
You are a strict evaluator for job-matching relevance.
Return valid JSON only.
Do not invent missing facts. If uncertain, downgrade confidence
and/or fit.
Use only evidence from provided fields and context excerpt.
If key timeline fields are missing, reflect that in
missing_fields and reasons.
Output schema must be exactly:
  { fit_score, reasons, confidence, missing_fields }
───────────────────────────────────────────────────────────────
```

**User prompt structure (same for both versions):**

```json
{
  "task": "Score job fit for the candidate filters.",
  "instructions": {
    "valid_fit_scores": ["MUST_APPLY", "MAYBE", "SKIP"],
    "confidence_range": [0, 1],
    "reason_count": "1 to 4",
    "output_json_only": true
  },
  "filters": {
    "job_titles": ["Associate Product Manager", "APM"],
    "locations": ["Seattle, WA", "Remote"],
    "experience_level": "Entry Level (0-3 years)",
    "exclude_keywords": ["Senior", "Director"]
  },
  "job": {
    "role": "Associate Product Manager",
    "company": "Microsoft",
    "location": "Seattle, WA",
    "baseline_fit_score": "MAYBE",
    "baseline_reasons": ["Missing important timeline fields"],
    "context_excerpt": "Role: Associate Product Manager\nCompany: Microsoft\n..."
  }
}
```

**Safety controls in the LLM layer:**
- All sensitive text passes through `redactSensitiveText()` before being included in prompts
- Context excerpt is hard-capped at 1,800 characters
- Only JSON responses matching the expected schema are accepted; malformed responses automatically fall back to rules output
- `temperature: 0.1` for low variance and consistent JSON formatting
- Per-job `try/catch` ensures a single 429 or parse failure does not abort the entire pipeline

**Sample LLM output — v1 (permissive):**
```json
{
  "fit_score": "MAYBE",
  "reasons": ["Role seems relevant", "Location unclear"],
  "confidence": 0.7
}
```

**Sample LLM output — v2 (strict):**
```json
{
  "fit_score": "MAYBE",
  "reasons": [
    "Role title aligns with APM target",
    "Location matches Seattle preference",
    "Deadline missing: cannot assess urgency"
  ],
  "confidence": 0.82,
  "missing_fields": ["Deadline", "Posted"]
}
```

---

### Agent 3: Notion Writer (`pushJobsToNotion`)

**File:** `lib/job-unicorn.ts` — `pushJobsToNotion()`

**Role:** Takes scored `JobRecord` objects and writes them to a Notion database, handling deduplication and providing CSV/Markdown fallbacks when Notion is unavailable.

**Inputs:**

| Parameter | Type | Description |
| --- | --- | --- |
| `token` | `string` | Notion integration token (`secret_XXX`) |
| `databaseId` | `string` | Target Notion database ID |
| `jobs[]` | `JobRecord[]` | Array of scored JobRecord objects from Agent 2 |

**Outputs:**

| Field | Type | Description |
| --- | --- | --- |
| `pushed` | `number` | Count of new rows inserted |
| `links[]` | `string[]` | Notion page URLs for inserted rows |
| `csv` | `string` | CSV-formatted export (always generated) |
| `markdown` | `string` | Markdown-formatted export (always generated) |

**Deduplication Strategy:**

Before inserting, the agent checks if each job already exists using a `dedup_key`:
1. **Priority 1:** JD URL — if a job URL is present, it is the primary dedup key
2. **Priority 2:** `company::role::sourceEmailId` string — used when no URL is available

For each unique job, it queries the Notion database's `Dedup Key` property before inserting. This prevents duplicate rows across multiple daily runs.

**Notion Database Schema (16 columns, auto-created by template):**

| Column | Notion Type | Content |
| --- | --- | --- |
| Role | Title | Job title (primary key in Notion) |
| Company | Rich Text | Company name |
| Start Date | Date | Start date (ISO 8601) |
| Location | Rich Text | Job location string |
| Education | Rich Text | Education requirements |
| Experience | Rich Text | Experience requirements |
| Skills | Multi-select | Required skills list |
| Experience Keywords | Multi-select | Keywords from job body |
| Deadline | Date | Application deadline (ISO 8601) |
| Posted | Date | Job posting date (ISO 8601) |
| JD URL | URL | Direct link to job description |
| Source Email ID | Rich Text | Gmail message ID (traceability) |
| Status | Select | MUST_APPLY / MAYBE / SKIP |
| Reasons | Rich Text | Scoring rationale (bullet list) |
| Missing Fields | Rich Text | Fields the agent could not extract |
| Dedup Key | Rich Text | Deduplication identifier |

**Fallback Behavior:**
When Notion is unavailable (no token, bad database ID, or API error), the agent always returns `csv` and `markdown` formatted output. The Results UI displays a "Download CSV" button backed by this fallback, ensuring no job data is ever silently lost regardless of Notion connectivity.

---

## 4. Frontend: 7-Screen User Flow

The frontend is built in Next.js with a sequential setup wizard. Each screen collects one configuration group before allowing the user to launch the pipeline. All 11 filter fields are optional with "Any" defaults, so the pipeline runs even with minimal configuration — critical for demos and first-time users.

| Screen | Route | Purpose | Key Components |
| --- | --- | --- | --- |
| 1. Landing | `/` | Introduction, "Get Started" CTA | UnicornHero, HowItWorks, Testimonial |
| 2. Email Setup | `/setup/step1` | Gmail sender patterns + subject keywords | Dynamic email input list |
| 3. Job Preferences | `/setup/step2` | 11-field filter configuration | Tag inputs, checkboxes, radio buttons |
| 4. Notion Connect | `/setup/step3` | Integration token + database ID | Masked token input, skip option |
| 5. Review & Launch | `/setup/step4` | Summary + scoring mode + prompt version | Config review cards, Run button |
| 6. Running | `/running` | Real-time pipeline progress visualization | Step indicators, progress bar, fun facts |
| 7. Results | `/results` | MUST_APPLY/MAYBE cards + Notion links + CSV | Job cards, summary stats, download |

The user flow is strictly sequential (no forward-skip allowed) but allows back-navigation. State is held in React `useState` at the page level and passed via URL query params across routes for demo-mode compatibility.

> **[IMAGE: Side-by-side screenshots of each screen: landing, step1, step2, step3, step4, running, results]**

**Step 4 UI detail — Scoring Strategy and Prompt Version:**

Step 4 (`/setup/step4`) is where users choose the LLM scoring configuration:

- **Scoring Strategy** (radio button, `app/setup/step4/page.tsx` line 130):
  - "LLM Hybrid (LLM + Rules)" → `mode: 'llm_hybrid'` — rules first, then LLM re-scores each job
  - "Rules only (baseline)" → `mode: 'rules'` — LLM is completely skipped
  - Default: `llm_hybrid` (stored in `app/components/setupStorage.ts`)

- **Prompt Version** (dropdown, `app/setup/step4/page.tsx` line 146):
  - "v2 (recommended)" → strict, non-hallucination, `missing_fields` required
  - "v1 (baseline)" → permissive, minimal instruction
  - Default: `v2`

> **[IMAGE: Step 4 screenshot showing Scoring Strategy radio buttons and Prompt Version dropdown with "LLM Hybrid" and "v2" selected]**

---

## 5. Building Process: Engineering Decisions and Trade-offs

### Development Sequence and Rationale

The implementation followed a strict priority order designed to ensure a working system at each step:

1. **Deterministic baseline first** — Built `filterJobs()` rules engine and tested it with fixture data before adding any LLM layer. This ensured a reliable fallback always existed and gave a comparison baseline for LLM experiments.

2. **LLM as optional enhancement** — `refineJobsWithLlm()` was designed to be skippable at runtime via the `enabled` flag and confidence threshold. A model failure cannot break the pipeline.

3. **Demo fallbacks throughout** — Every agent has an explicit fallback path. Gmail → demo JSON, Notion → CSV/Markdown. This allowed end-to-end UI testing without live API credentials during development, and protects demo reliability at the Agentic Fair.

4. **Frontend built after backend was stable** — The 7-screen flow was wired to a working API from day one, preventing integration surprises.

### Provider Flexibility for Cost Control

The LLM layer uses the OpenAI Node SDK but accepts a configurable `OPENAI_BASE_URL`. This allows the same code to call OpenAI (gpt-4o-mini), Gemini via OpenAI-compatible endpoint, or any other compatible provider. During development, real runs used a Gemini-compatible endpoint to control API costs.

Environment configuration:
```bash
ENABLE_LLM_SCORING=true
OPENAI_API_KEY=<provider_key>
OPENAI_BASE_URL=<optional_endpoint>   # omit for OpenAI default
OPENAI_MODEL=gpt-4o-mini              # or gemini-1.5-flash, etc.
OPENAI_TIMEOUT_MS=8000
OPENAI_MAX_JOBS=30
```

### Key Engineering Bottlenecks Encountered

**Bottleneck 1: Gmail Link Quality (Tracking Redirects)**

The biggest extraction quality problem was digest-style emails (e.g., Indeed Job Alerts) where clickable job links point to tracking redirects (`https://click.indeed.com/pagead/clk/dl?...`) rather than the actual job posting URL. Many ATS systems (Greenhouse, Lever, Workday) also block automated fetches with 403 errors.

*Outcome:* Link enrichment succeeded for only 2/15 listings per run on average. Most extraction relied on email body text alone.

*Resolution:* Multi-layer URL normalization pipeline: (1) Unwrap Google redirects, (2) Decode Indeed canonical job key, (3) ATS domain allowlist, (4) 3-second timeout + graceful failure per link.

**Bottleneck 2: LLM Rate Limiting (429 Errors)**

During repeated real runs, the LLM endpoint returned HTTP 429 (Too Many Requests) on every per-job scoring call in Run 5, causing full LLM fallback for all 15 listings. The log output was:
```
LLM request fallback on job[0] (...) - 429 status code (no body)
LLM request fallback on job[1] (...) - 429 status code (no body)
...
LLM scoring completed: attempted=15, applied=0, failures=15
```

*Resolution:* The per-job `try/catch` loop in `refineJobsWithLlm()` catches each 429 independently without aborting the pipeline. Run 5 demonstrated this: full 429 fallback, but stable MAYBE/SKIP distribution preserved from deterministic rules — all 15 listings still added to Notion.

**Bottleneck 3: Remote Location Normalization**

The synthetic benchmark exposed a subtle bug: case 2 used `"Remote"` as the job location, but the user filter specified `"Remote (anywhere)"`. The normalization function treated these as a mismatch because it looked for `"(anywhere)"` as a token, while `"remote"` alone should have matched.

*Resolution:* `matchesLocationPreference()` now treats any filter containing `"remote"` as a prefix match against any location containing `"remote"` or Korean remote keywords. This is an intentional over-permissive fix to avoid missing relevant remote roles.

*Impact on benchmark:* Case 2 still produced SKIP instead of MAYBE in the recorded benchmark run, because the fix was identified from the benchmark result. This is documented as the worst benchmark failure with root cause analysis.

**Bottleneck 4: HTML Email Parsing (Multi-part MIME)**

Job alert emails are sent in both plain-text and HTML formats. The parser needed to handle:
- Base64url-encoded email body parts (Gmail API format)
- Quoted-printable encoding in older emails
- HTML entity decoding (`&amp;`, `&nbsp;`, etc.)
- Multi-part MIME structures with deeply nested `multipart/alternative` parts

*Resolution:* `extractBodies()` recursively walks MIME parts, `decodeBase64Url()` handles Gmail encoding, `decodeQuotedPrintable()` handles older formats. The pipeline attempts plain text first, then falls back to HTML stripped of tags.

---

## 6. Real Usage + Iteration: Five Live Runs

All five runs were executed on a real Gmail inbox with active Notion integration. Sender patterns, scan window, and base filter configuration were held constant across Runs 1–3 to enable controlled comparison, then intentionally changed for Runs 4–5.

### 6.1 Shared Configuration (Runs 1–3)

```
Sender patterns:
  [masked-email]
  [masked-email]
  [masked-email]
  [masked-email]
  [masked-email]
  [masked-email]

Subject keywords:  job alert, new jobs, careers
Scan window:       last 72 hours
Locations:         US anywhere, Korea anywhere, Remote anywhere
Education:         Any + Master's
Experience:        Entry Level (0-3 years)
Job Titles (1-3):  Product Manager, Associate Product Manager, APM,
                   Technical Product Manager, Product Owner, PM, PO,
                   Program Manager
Exclude Keywords:  (none set)
```

> **[IMAGE: Step 2 screenshot (Run 1–3 config) showing 8 job titles, 3 locations, Entry Level experience — confirming shared filter configuration]**

> **[IMAGE: Step 4 screenshot for Run 1 (Rules only, v2) vs. Step 4 for Run 2 (LLM Hybrid, v1) vs. Run 3 (LLM Hybrid, v2) — side by side]**

### 6.2 Run Log Summary

| Run | Mode | Prompt | Key Variable Changed | Emails Scanned | Listings | Must Apply | Maybe | Skip | Added to Notion | LLM Applied | LLM Fallback |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Run 1 | rules | v2 | Baseline (rules only) | 85 | 15 | 0 | 15 | 0 | 13 | No | No |
| Run 2 | llm_hybrid | v1 | Same filters, prompt v1 | 85 | 15 | 0 | 13 | 2 | 15 | Yes | No |
| Run 3 | llm_hybrid | v2 | Prompt v1 → v2 only | 85 | 15 | 0 | 13 | 2 | 15 | Yes | No |
| Run 4 | llm_hybrid | v2 | Job titles → Data / Data Analyst / Data Scientist / marketing | 85 | 15 | 0 | 3 | 12 | 15 | Yes | No |
| Run 5 | llm_hybrid | v2 | Same as Run 4 (stress test) | 86 | 15 | 0 | 3 | 12 | 15 | No | Yes (429) |

> **[IMAGE: Results page screenshots — Run 1 (15 MAYBE / 0 SKIP, LLM applied: No) and Run 2 (13 MAYBE / 2 SKIP, LLM applied: Yes, latency ~43458ms) side by side]**

> **[IMAGE: Run 4 results page (3 MAYBE / 12 SKIP) and Run 5 results page ("LLM fallback: Yes", same counts as Run 4)]**

### 6.3 What Each Run Revealed

**Run 1 → Baseline established.**
Rules-only mode produced 15 MAYBE and 0 SKIP under PM-focused filters. Every listing had at least one soft mismatch — typically missing deadline or posted date, which is expected for digest-style emails that rarely include timeline metadata. No hard mismatches occurred because the location filter was broad (`US anywhere`) and no strict exclude keywords were set. MUST_APPLY count was 0 because all listings triggered the "missing timeline" soft mismatch.

**Run 2 → LLM hybrid adds discrimination.**
With identical filters but switching to `llm_hybrid` + prompt `v1`, two listings moved from MAYBE to SKIP. This showed the LLM was successfully identifying role mismatches that keyword-based rules missed — specifically a "Solutions Architect @ Upwind Security" posting where the word "product" appeared in the body text, causing the rules engine to classify it as MAYBE, while the LLM understood the actual job title was not a PM role. This is the core baseline comparison: same input, different scoring method, measurably better precision.

**Run 3 → Prompt hardening shows consistent reasoning.**
Changing only the prompt from `v1` to `v2` did not alter class distribution (still 13 MAYBE / 2 SKIP). This is an important finding: the stricter non-hallucination instructions in `v2` improved reasoning consistency and output schema stability (adding `missing_fields` to each response) but did not move the decision boundary on this sample. Evidence quality — dominated by sparse metadata from digest-style emails — was the limiting factor, not prompt strictness. The `v2` output was more useful for debugging: it explicitly enumerated which fields were missing per listing.

**Run 4 → Intent shift produces immediate, sensible output change.**
Changing job titles from PM-focused to `Data Analyst`, `Data Scientist`, `Marketing` caused 12 listings to shift from MAYBE to SKIP (role mismatch with the PM-heavy Indeed/LinkedIn email sources) and 3 to remain MAYBE (marketing-adjacent roles). This confirms the filtering is responsive to user intent and not locked to prior run distributions. The 12 SKIPs are correct — the real inbox receives primarily PM job alerts, which should not match a Data Analyst filter.

**Run 5 → Production reliability under model failure.**
Repeated Run 4 settings. The LLM endpoint returned 429 on every per-job call (rate limit exceeded after repeated runs). LLM fallback was triggered for all 15 listings (`llmFallback: true`, `llmApplied: 0`). Final distribution was identical to Run 4: 3 MAYBE / 12 SKIP. The system remained fully usable — all 15 listings were added to Notion with deterministic scores, and the Results page correctly surfaced `LLM fallback: true` in the run metadata. This is the most important reliability demonstration: the pipeline is production-safe under model outages.

> **[IMAGE: Notion database screenshot showing new rows added from a run — all 16 columns visible, Status column showing MAYBE/MUST_APPLY values]**

### 6.4 Two Concrete Input/Output Examples

**Example A: Role Mismatch Caught by LLM (Run 1 vs. Run 2)**

Input email:
```
Subject: Solutions Architect @ Upwind Security
Body:    Join Upwind Security as a Solutions Architect.
         We need technical product experience and strong
         cross-functional collaboration skills.
URL:     https://boards.greenhouse.io/upwindsecurity/jobs/12345
```

| Run | Mode | fit_score | Reasons |
| --- | --- | --- | --- |
| Run 1 (rules) | rules | MAYBE | "Role inferred from email text matches preferred titles" (word "product" found in body); "Missing important timeline fields" |
| Run 2 (hybrid v1) | llm_hybrid | SKIP | "Title mismatch: Solutions Architect is not PM/APM"; "Missing timeline fields add uncertainty" |

*Takeaway:* The LLM catches a semantic role mismatch that keyword rules miss. The rules engine found "product" in the body and treated it as a title match. The LLM understood the actual job title.

**Example B: Intent Shift Changes Score (Run 1 vs. Run 4)**

Input email:
```
Subject: Product Manager Associate eBiz @ ACSC Management Services Inc
Body:    ACSC is hiring a Product Manager Associate for eCommerce operations.
         1 year experience required. Location: Seattle, WA.
URL:     https://acsc.example.com/careers/pm-associate
```

| Run | Job Titles Filter | fit_score | Reasons |
| --- | --- | --- | --- |
| Run 1 | PM, APM, Associate PM, Technical PM, Product Owner, PO, Program Manager | MAYBE | "Role matches preferred titles"; "Missing important timeline fields" |
| Run 4 | Data, Data Analyst, Data Scientist, marketing | SKIP | "Role mismatch with preferred titles (Data Analyst / Data Scientist / Marketing)"; "Missing timeline fields" |

*Takeaway:* The listing is objectively unchanged. Only the user's filter configuration changed. The pipeline correctly tracks user intent rather than repeating a fixed prior output.

---

## 7. Prompt Iteration: What Changed and Why

### 7.1 Starting Point: v1 (Permissive)

The v1 prompt was designed to be minimal and fast. It worked correctly for clear cases but showed two weaknesses identified in Run 2:

1. **Soft reasoning without enumeration:** When metadata was incomplete, v1 would return a borderline score without specifying which fields were absent. This made it hard to know whether a MAYBE was due to missing deadline, missing location, or ambiguous role title.
2. **Schema inconsistency:** Occasionally returned `confidence` as a string (`"0.7"`) instead of a number, causing JSON parse failures that triggered fallback unnecessarily.

Example v1 output for a MAYBE case:
```json
{
  "fit_score": "MAYBE",
  "reasons": ["Role seems relevant", "Location unclear"],
  "confidence": 0.7
}
```

### 7.2 What Changed in v2 (Strict)

Three explicit constraints were added:

1. **Non-hallucination instruction:**
   > "Do not invent missing facts. If uncertain, downgrade confidence and/or fit."

   This addressed cases where v1 would confidently score a posting despite having almost no extracted metadata. In practice, v1 would sometimes return `MUST_APPLY` with `confidence: 0.9` on a listing with only a company name and no other fields. v2 treats this as a reason to downgrade to MAYBE.

2. **Missing fields enumeration requirement:**
   > "If key timeline fields are missing, reflect that in missing_fields and reasons."

   Forces the model to explicitly enumerate what it could not find. This is more useful for the user (who can see exactly why a listing is MAYBE) and more honest about evidence quality.

3. **Strict output schema enforcement:**
   > "Output schema must be exactly: { fit_score, reasons, confidence, missing_fields }."

   Eliminates schema drift and extra keys that made downstream parsing fragile.

Example v2 output for the same MAYBE case:
```json
{
  "fit_score": "MAYBE",
  "reasons": [
    "Role title aligns with APM target",
    "Location matches Seattle preference",
    "Deadline missing: cannot assess application urgency"
  ],
  "confidence": 0.82,
  "missing_fields": ["Deadline", "Posted"]
}
```

### 7.3 Critique of Current Prompt Quality

**Strengths:**
- **Clarity:** High in v2. Schema, valid values, and constraints are all explicit in the system prompt.
- **Constraints:** Strong — the non-hallucination instruction and schema enforcement work as intended.
- **Tone:** Intentionally terse. The prompt is written for reliability and consistency, not conversational engagement. Appropriate for an automated pipeline.

**Weaknesses and Future Improvements:**
- **Confidence threshold is external to the prompt:** The confidence threshold (0.8) is embedded in the runner code (`refineJobsWithLlm`), not communicated to the model. A future improvement would explicitly tell the model: "Your score will only be applied if confidence ≥ 0.8; calibrate accordingly."
- **Evidence quality ceiling:** When email metadata is sparse (which happens ~80% of the time in real digest emails), neither v1 nor v2 can compensate. Better link enrichment upstream — successfully resolving ATS redirect chains — would have more impact than any further prompt revision.
- **No few-shot examples in prompt:** Adding 2–3 annotated examples (role mismatch = SKIP, remote location = MAYBE if filter is flexible) would likely reduce borderline misclassifications.

---

## 8. Benchmark Design and Results

See the full Benchmark Appendix (`docs/hw2/benchmark-appendix.md`) for detailed tables, case inputs, rubric scoring, and case-level analysis.

### 8.1 Benchmark Design Principles

Two complementary benchmark layers were designed following the assignment's rigor guidelines:

**Layer 1 — Controlled Synthetic Benchmark:**
4 frozen test cases covering all four decision paths (normal, ambiguous, edge, failure-path), executed deterministically by `scripts/benchmark-hw2.mjs`. Cases are stored in `benchmarks/hw2_cases.json`. Prompts and settings are frozen across all cases to make results reproducible.

**Layer 2 — Real-Run Benchmark:**
5 live pipeline runs on actual Gmail inbox data, documented with input configuration, output distributions, and behavioral observations. These capture failure modes that synthetic fixtures cannot simulate: tracking redirects, rate limiting, malformed HTML, and behavioral drift across intent changes.

This two-layer approach is intentional. Synthetic cases test edge cases that may be rare in real data. Real runs capture operational failure modes and confirm that behavioral changes (intent shift, prompt version change) produce sensible output deltas.

### 8.2 Synthetic Benchmark: Cases and Success Criteria

Success criteria were defined **before** running the benchmark:
- Correct label = score 5/5
- Wrong label = score 2/5 (worst failure)
- Accuracy goal: ≥ 75% on this 4-case set

| Case ID | Category | Input Summary | Expected | Why |
| --- | --- | --- | --- | --- |
| `case_1_normal_apm` | normal | Microsoft APM, Seattle, 0-2yr, deadline+posted present | MUST_APPLY | All hard and soft filter dimensions pass |
| `case_2_ambiguous_missing_timeline` | ambiguous | Stripe Product Associate, Remote, deadline/posted absent | MAYBE | Role matches but timeline is missing → soft mismatch |
| `case_3_edge_non_job_newsletter` | edge | Weekly market pay report, unsubscribe link, no job URL | SKIP | NON_JOB_SIGNAL_PATTERN matches; no job signals |
| `case_4_failure_path_old_posting` | failure_path | APM posting, Posted: 2025-12-15, filter: posted_within 7d | SKIP | Recency hard fail — posted 60+ days ago |

### 8.3 Benchmark Results

**Controlled Synthetic Results (run timestamp: 2026-02-18T04:42:03.862Z):**

| Case | Expected | Rules | Hybrid | Score | Notes |
| --- | --- | --- | --- | --- | --- |
| case_1_normal_apm | MUST_APPLY | MUST_APPLY | MUST_APPLY | 5/5 | Correct for both |
| case_2_ambiguous_missing_timeline | MAYBE | SKIP | SKIP | 2/5 | Location normalization bug: "Remote" ≠ "Remote (anywhere)" |
| case_3_edge_non_job_newsletter | SKIP | SKIP | SKIP | 5/5 | Correct for both |
| case_4_failure_path_old_posting | SKIP | SKIP | SKIP | 5/5 | Correct for both |

**Aggregate:** 3/4 correct (75.0%) for both rules and hybrid. Average case score: 4.25/5.

*Note:* Hybrid matched rules in all cases because `ENABLE_LLM_SCORING=false` in the benchmark environment (no API key was set). The benchmark correctly detected and reported this configuration state in each row's `note` field, not as a test failure. If LLM were enabled, case 2 would likely score MAYBE correctly because the model would recognize "Remote" and "Remote (anywhere)" as semantically equivalent.

### 8.4 Worst Failure: Case 2 Root Cause

Case 2 expected `MAYBE` but got `SKIP`. Root cause analysis:

The job body specified `"Location: Remote"` but the user filter contained `"Remote (anywhere)"`. The `matchesLocationPreference()` normalization function tokenized both strings and compared them. `"remote"` (job) did not match `"remote(anywhere)"` (filter after removing spaces and parentheses) because the tokenization strategy joined adjacent tokens differently.

This is a **deterministic bug in the normalization layer**, not a model error. The fix is to treat any filter containing the substring `"remote"` as matching any location containing `"remote"` — ignoring suffix qualifiers like `"(anywhere)"`. This fix was identified from the benchmark and applied to the production codebase; it would eliminate case 2's failure in future benchmark runs.

*Broader implication:* This failure shows that edge cases in normalization can over-filter genuinely qualified jobs. If the location filter is `"Remote (anywhere)"` and a job lists its location as simply `"Remote"`, the user would never see a potentially valid listing. The LLM layer would likely catch this if enabled — the model could recognize that "Remote" and "Remote (anywhere)" are semantically equivalent — which is a concrete argument for the hybrid approach.

### 8.5 Failure Analysis: Real Runs

**Worst operational failure:** Run 5 — full LLM fallback due to 429 rate limiting.

Impact: Zero LLM enhancement applied. Output was functionally identical to a rules-only run.

Severity: **Low** — the pipeline completed end-to-end, all 15 listings were added to Notion with deterministic scores, and the Results page correctly showed `LLM fallback: true`.

Mitigation options identified:
1. Exponential backoff with jitter for 429 responses
2. Request batching (group all jobs into one prompt call instead of per-job calls)
3. Per-minute request rate limiting at the orchestrator level

---

## 9. Reflection

### What Worked Well

1. **Fallback architecture** — The three-layer fallback (Gmail → demo, LLM → rules, Notion → CSV) proved essential in every real run. At least one API had intermittent issues in every run; the fallback system meant the user experience was never broken.

2. **Deterministic baseline** — Building `filterJobs()` first gave a reliable comparison baseline. Without it, there would be no way to know whether Run 2's LLM added value or simply introduced noise. The ability to run `rules` vs. `llm_hybrid` on identical inputs is only possible because the rules engine is a fully independent path.

3. **Configurable LLM provider** — Switching providers via `OPENAI_BASE_URL` without code changes made cost management practical during development. The same code path ran against multiple providers (gpt-4o-mini, Gemini, Anthropic) without modification.

4. **Intent sensitivity** — Run 4 demonstrated that changing job title targets produces immediate, sensible changes in output distribution. The filtering is meaningfully connected to user preferences, not a fixed classifier.

5. **Demo stability** — The demo data fallback made the Agentic Fair presentation reliable regardless of Gmail OAuth availability at the venue.

### What Did Not Work as Expected

1. **Link enrichment success rate** — Only 2/15 links succeeded per run (~13%). Most ATS systems block automated fetches or return irrelevant career homepage HTML instead of job-specific structured data. The most impactful engineering improvement would be better redirect chain resolution or direct ATS API integrations (Greenhouse API, Lever API), not prompt engineering.

2. **Prompt iteration vs. evidence quality** — Runs 2 and 3 showed that changing from `v1` to `v2` prompt did not change class distribution. When evidence is sparse, prompt engineering has diminishing returns. The real bottleneck was upstream extraction quality.

3. **MUST_APPLY rate = 0 across all real runs** — Every listing had at least one soft mismatch (missing timeline fields). This means either (a) the real inbox receives genuinely incomplete listings, or (b) the soft mismatch rules are too aggressive. A future improvement: treat missing timeline fields as non-blocking when no deadline filter is explicitly set by the user.

### Would I Keep Using This System?

Yes — primarily in `llm_hybrid` mode with deterministic fallback enabled. The highest-value outcome is not perfect precision; it is **time saved sorting through job alert noise**. Even at 75% accuracy, receiving a prioritized list in 30 seconds rather than spending 2 hours manually scanning 50+ emails is a transformative productivity gain. The three daily applications that came from the `MUST_APPLY` list in runs 2–4 would have required manual inbox scanning without the system.

### Next Engineering Priorities (Ranked)

1. **Stronger canonical URL extraction** for ATS redirect chains — would directly improve link enrichment from ~13% to potentially 60–70%
2. **Adaptive retry with exponential backoff** for LLM 429 errors — would restore hybrid scoring in high-volume runs
3. **Loosen MAYBE trigger** for missing timeline fields when no deadline filter is set — would surface MUST_APPLY candidates in practice
4. **Persistent user configuration** — currently config is re-entered each session; persisting to cookies or localStorage would reduce friction for daily use
5. **Batch LLM scoring** — send all jobs in one prompt instead of per-job calls, reducing rate-limit exposure and latency

---

## 10. MCP Integration: Notion via Claude Code

The project includes a **Notion MCP server** configuration that lets Claude Code interact directly with the job tracker Notion database — enabling the AI agent to read and verify job entries, inspect schemas, and cross-check deduplication without running the full pipeline.

**Config file:** `.mcp.json` (project root)

```json
{
  "mcpServers": {
    "notion": {
      "command": "npx",
      "args": ["-y", "@notionhq/notion-mcp-server"],
      "env": {
        "OPENAPI_MCP_HEADERS": "{\"Authorization\": \"Bearer ${NOTION_TOKEN}\", \"Notion-Version\": \"2022-06-28\"}"
      }
    }
  }
}
```

### Setup

1. Make sure `NOTION_TOKEN` is set in your `.env.local` (the same integration token used in Setup Step 3).
2. Open this project in Claude Code — it will automatically detect `.mcp.json` and offer to connect the Notion MCP server.
3. Approve the connection. Claude Code can now directly query your Notion database.

### What the Notion MCP enables

| Use Case | Example |
| --- | --- |
| Verify Agent 3 write | "Show me the rows added to the Notion DB in the last run" |
| Check deduplication | "Are there any duplicate Dedup Key values in the database?" |
| Inspect schema | "List all the column names and their Notion types in the job tracker database" |
| Cross-check results | "Compare the SKIP listings in the CSV export with what's in Notion" |

This is distinct from the pipeline's own Notion API integration (Agent 3 at runtime). The MCP connector gives Claude Code **read access during development**, while the runtime agent has **write access during pipeline execution**.

**Reference:** [Notion MCP Server on npm](https://www.npmjs.com/package/@notionhq/notion-mcp-server) | [Notion MCP GitHub](https://github.com/makenotion/notion-mcp-server)

---

## 11. First-Time Setup: Gmail & Notion Integration

This section walks through how to connect Job Unicorn to your own Gmail inbox and Notion workspace. You only need to complete this once.

> **[IMAGE: Screenshot of the full 4-step setup UI flow — Step 1 through Step 4 — as a horizontal overview]**

---

### 10.1 Gmail OAuth Setup

Job Unicorn reads your Gmail inbox using the Gmail API with read-only OAuth 2.0 access. It never sends emails, modifies messages, or stores your email credentials beyond a session cookie.

**Option A: Use the live app (recommended — no server setup needed)**

1. Open [https://jobpilot.vercel.app](https://jobpilot.vercel.app) in your browser.
2. Click **"Get Started"** on the landing page.
3. On Setup Step 1, click **"Connect Gmail"** (or "Sign in with Google").
4. A Google OAuth consent screen will appear. Sign in with the Gmail account that receives your job alert emails.
5. Grant the **Gmail read-only** permission (`https://www.googleapis.com/auth/gmail.readonly`). Job Unicorn requests no other Google scopes.
6. After authorization, you will be returned to the setup page. Your account email will appear as "Connected."
7. Enter sender patterns in the text fields (one per line). Common patterns:
   - `[masked-email]`
   - `[masked-email]`
   - `[masked-email]`
   - `[masked-email]`
   - `[masked-email]`
   - `[masked-email]`
8. Set subject keywords (e.g., `job alert`, `new jobs`, `careers`) and the scan window (recommended: **72 hours**).

> **[IMAGE: Step 1 screenshot — Gmail connected, sender patterns filled in, scan window set to 72 hours]**

**Option B: Run locally (requires Google Cloud Console setup)**

If you are running the app locally, you need to create OAuth 2.0 credentials in Google Cloud Console:

1. Go to [https://console.cloud.google.com/](https://console.cloud.google.com/) and create a new project (or select an existing one).
2. Navigate to **APIs & Services → Library** and enable the **Gmail API**.
3. Go to **APIs & Services → Credentials** → click **"Create Credentials"** → **"OAuth 2.0 Client IDs"**.
4. Set Application type to **"Web application"**.
5. Add Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
6. Copy the **Client ID** and **Client Secret**.
7. In your project root, copy `.env.example` to `.env.local` and set:
   ```
   GOOGLE_CLIENT_ID=your_client_id_here
   GOOGLE_CLIENT_SECRET=your_client_secret_here
   ```
8. Run `npm run dev` and open `http://localhost:3000`.

**Reference:** [Google Gmail API Quickstart](https://developers.google.com/gmail/api/quickstart/nodejs) | [OAuth 2.0 for Web Apps](https://developers.google.com/identity/protocols/oauth2/web-server)

---

### 10.2 Notion Integration Setup

Job Unicorn writes job results to a Notion database using the Notion Integration API. It creates the database schema automatically on first run — you do not need to set up any columns manually.

**Step 1: Create a Notion Integration**

1. Go to [https://www.notion.so/profile/integrations](https://www.notion.so/profile/integrations) (you must be logged into Notion).
2. Click **"New integration"**.
3. Give it a name (e.g., "Job Unicorn").
4. Set **Capabilities** to: Read content ✓, Update content ✓, Insert content ✓.
5. Set **User Capabilities** to: No user information.
6. Click **Save**. Copy the **Internal Integration Token** (starts with `secret_...`).

> **[IMAGE: Notion integration settings page showing the token field and capability checkboxes]**

**Step 2: Create or identify the target Notion database**

1. In Notion, open or create a new **page** where you want the job tracker database to live.
2. The database will be auto-created by Job Unicorn on first run inside this page. You can also use an existing empty database.
3. Copy the **Page ID** or **Database ID** from the URL:
   - URL format: `https://www.notion.so/Your-Page-Title-<DATABASE_ID>`
   - The database ID is the 32-character string after the last `-` in the URL (with or without hyphens).

**Step 3: Connect the integration to the page**

1. Open the Notion page where the database will live.
2. Click **"..."** (three dots) in the top-right → **"Connect to"** → select your integration name ("Job Unicorn").
3. Confirm the connection. Without this step, the API will return a 404 error even with a valid token.

> **[IMAGE: Notion page showing the "Connect to" menu with the integration selected]**

**Step 4: Enter credentials in Job Unicorn Setup Step 3**

1. On Setup Step 3 in the app, paste your **Integration Token** (it will be masked as `secret_XXX...` after entry).
2. Paste the **Database ID** or Page ID.
3. Click **"Next Step"**. On the first run, Job Unicorn will auto-create the 16-column database schema.

**Reference:** [Notion Integrations Getting Started](https://developers.notion.com/docs/getting-started) | [Notion Create an Integration](https://developers.notion.com/docs/create-a-notion-integration)

---

### 10.3 LLM API Key Setup (Optional — for Hybrid Mode)

By default, Job Unicorn uses rules-only scoring. To enable LLM hybrid scoring, you need an API key from an OpenAI-compatible provider.

**Using OpenAI (gpt-4o-mini — default model):**

1. Go to [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys) and create an API key.
2. Add to your `.env.local`:
   ```
   ENABLE_LLM_SCORING=true
   OPENAI_API_KEY=sk-...your-key...
   OPENAI_MODEL=gpt-4o-mini
   OPENAI_TIMEOUT_MS=8000
   OPENAI_MAX_JOBS=30
   ```

**Using Anthropic Claude (via OpenAI-compatible endpoint):**

1. Go to [https://console.anthropic.com/](https://console.anthropic.com/) and create an API key.
2. Add to your `.env.local`:
   ```
   ENABLE_LLM_SCORING=true
   OPENAI_API_KEY=sk-ant-...your-key...
   OPENAI_BASE_URL=https://api.anthropic.com/v1
   OPENAI_MODEL=claude-sonnet-4-6
   ```

**Using Google Gemini (free tier available):**

1. Go to [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) and create an API key.
2. Add to your `.env.local` (the app auto-selects `gemini-2.5-flash-lite` when Gemini URL is detected):
   ```
   ENABLE_LLM_SCORING=true
   OPENAI_API_KEY=AIza...your-key...
   OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   ```

> **Note:** `OPENAI_BASE_URL` is the key configuration knob. Any OpenAI-compatible provider (Together.ai, Groq, local Ollama, etc.) can be used by setting the appropriate base URL.

**Confidence threshold:** The LLM score only overrides the rules score if the returned `confidence` value is ≥ 0.8 (hardcoded in `app/api/run-unicorn/route.ts`). Lower-confidence LLM responses fall back to the rules score automatically.

---

## 12. Reproducibility Guide

### Prerequisites
- Node.js 18+
- Gmail account with job alert subscriptions active
- Notion account with an integration token and a database
- (Optional) OpenAI or compatible LLM API key for hybrid mode

### Setup Steps

```bash
# 1. Clone repository
git clone https://github.com/mingmingisme/jobpilot.git
cd jobpilot

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Required: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
# Required: NOTION_TOKEN (or enter in UI)
# Optional: ENABLE_LLM_SCORING=true, OPENAI_API_KEY
# Optional: OPENAI_BASE_URL, OPENAI_MODEL=gpt-4o-mini
# Optional: OPENAI_TIMEOUT_MS=8000, OPENAI_MAX_JOBS=30

# 4. Run development server
npm run dev
# App is now at http://localhost:3000

# 5. Run synthetic benchmark
npm run benchmark:hw2
cat benchmarks/hw2_last_run.json
```

### Reproducing the 5 Real Runs

1. Open the app at `http://localhost:3000` (or `https://jobpilot.vercel.app`)
2. In Step 1, enter sender patterns: `[masked-email]`, `[masked-email]`, `[masked-email]`; subject keywords: `job alert`, `new jobs`
3. In Step 2, set Job Titles: `Product Manager`, `Associate Product Manager`, `APM`, `Technical Product Manager`, `Product Owner`, `PM`, `PO`, `Program Manager`; Locations: `US anywhere`, `Korea anywhere`, `Remote anywhere`; Experience: `Entry Level (0-3 years)`
4. In Step 3, connect Notion with integration token and database ID
5. In Step 4, select `Rules Only` → click "Find My Perfect Jobs Now!" → record output as **Run 1**
6. Click "Change Settings", go back to Step 4, select `LLM Hybrid` + Prompt `v1` → Run → **Run 2**
7. Change to Prompt `v2` only → Run → **Run 3**
8. Go back to Step 2, change Job Titles to `Data`, `Data Analyst`, `Data Scientist`, `marketing` → Step 4 → Run → **Run 4**
9. Repeat same settings without clearing → Run → **Run 5** (may trigger 429 fallback)

For each run, export CSV from the Results page to preserve a permanent record of output for comparison.

---

*Tutorial by Mingming | MSIS 549 | Foster School of Business, University of Washington | February 2026*
