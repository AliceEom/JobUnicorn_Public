# HW2 Demo Video Script
## Job Unicorn — Path B SDK Workflow
### MSIS 549 | Foster School of Business, University of Washington | February 2026

---

## Target Runtime: 3–4 minutes (aim for 3:45)

## Recording Checklist (Before You Hit Record)

- [ ] Browser zoom set to 125% so text is readable on export
- [ ] API keys, Notion tokens, and Gmail OAuth tokens are hidden (use blur or cover)
- [ ] Browser autofill disabled or form fields cleared
- [ ] Notion database tab open and ready to switch to at 2:30
- [ ] Run 1 result screenshot ready (for baseline comparison)
- [ ] Run 2/3 result screenshot ready (for hybrid comparison)
- [ ] Run 4 result screenshot ready (for intent-shift comparison)
- [ ] Run 5 result page ready (shows "LLM fallback: true")
- [ ] Terminal window closed (no sensitive env vars visible)
- [ ] Cursor movement: slow and deliberate — at least 1 second pause on key metrics

---

## Full Narration Script with On-Screen Actions

---

### SEGMENT 1: Problem Setup (0:00 – 0:30)

**[On screen: Gmail inbox tab — show a dense inbox with 50+ job alert emails from Indeed, LinkedIn, Glassdoor. Scroll slowly to show the volume. Do not open any email.]**

> "Every morning, job seekers like me wake up to an inbox that looks like this. Fifty, sometimes eighty job alert emails. LinkedIn Job Alerts, Indeed alerts, Glassdoor, company career newsletters — all arriving overnight. The process to sort through these manually? Open each one, check if the role matches, verify the location, confirm the experience level, click through to the actual job page, then manually copy the company name, title, deadline, and link into a Notion tracker. That takes two to three hours. Every. Single. Day. Before you've even started applying."

**[Pause 1 second. Switch tabs to Job Unicorn landing page.]**

---

### SEGMENT 2: Solution Introduction (0:30 – 0:55)

**[On screen: Job Unicorn landing page — `https://jobpilot.vercel.app`. Let the unicorn hero animation play for 2 seconds. Then slowly scroll down to the "How It Works" section showing the 4 steps.]**

> "This is Job Unicorn — an agentic AI pipeline I built for MSIS 549. It automates exactly that bottleneck: scrape job alert emails from Gmail, extract structured information using AI, filter by your preferences, and write matched jobs directly to your Notion database. Let me show you a live run."

**[Click "Get Started" button.]**

---

### SEGMENT 3: Setup — Step 1, Email Sources (0:55 – 1:20)

**[On screen: `/setup/step1` — Email Senders setup screen]**

> "Step 1 is where I tell the system which email addresses to monitor. I'm using real sender patterns from my inbox: Indeed job alerts, Glassdoor, and a few career newsletters. I also set subject keywords like 'job alert' and 'new jobs' to narrow down which emails to process. The scan window is the last 72 hours — this is configurable, but 72 hours is the default so I don't miss anything posted over a weekend."

**[Point cursor slowly at the sender list entries. Point at the scan window setting. Do not modify anything — fields should already be filled from a prior run.]**

**[Click "Next Step".]**

---

### SEGMENT 4: Setup — Step 2, Job Preferences (1:20 – 1:45)

**[On screen: `/setup/step2` — Job Preferences filter screen]**

> "Step 2 is the filtering configuration. These are the 11 fields the agent extracts and filters on: job titles, exclude keywords, locations, experience level, education, skills, and so on. I have eight target titles here: 'Product Manager,' 'Associate Product Manager,' 'APM,' 'Technical Product Manager,' 'Product Owner,' 'PM,' 'PO,' and 'Program Manager.' No exclude keywords are set for this run — I'm keeping the net wide. Location is US anywhere, Korea anywhere, or Remote. Experience: entry level, 0 to 3 years. Education: Any or Master's. All fields are optional — if you leave something as 'Any,' the agent skips that filter dimension entirely."

**[Move cursor over each section as you mention it: titles, exclude keywords, locations, experience radio button.]**

**[Click "Next Step".]**

---

### SEGMENT 5: Setup — Step 3, Notion Connection (1:45 – 2:00)

**[On screen: `/setup/step3` — Notion connection screen. Token field should show `secret_XXX...` masked.]**

> "Step 3 connects Notion. I paste my integration token here — it's masked for security — and the database ID. The agent will auto-create the job tracker database schema if it doesn't already exist, with 16 columns including role, company, status, deadline, and the direct JD link. If Notion fails for any reason, the pipeline falls back to CSV and Markdown output so no data is lost."

**[Click "Next Step".]**

---

### SEGMENT 6: Setup — Step 4, Review & Launch (2:00 – 2:20)

**[On screen: `/setup/step4` — Review and launch screen. Show the config summary cards. Highlight the scoring mode selector.]**

> "Step 4 is the launch screen. I can see a summary of everything I've configured and choose a scoring strategy. For this demo, I'm running 'LLM Hybrid' mode with the version 2 prompt — that means the agent first scores every listing with deterministic rules, then sends each job to the LLM for re-evaluation. The LLM uses a strict v2 prompt: no hallucination, must enumerate missing fields, JSON output only. The LLM score only overrides the rules score if its confidence is 0.8 or higher. Lower confidence? It keeps the rules score. The model used is configurable — in my runs, I used an OpenAI-compatible endpoint with gpt-4o-mini."

**[Point at the scoring mode selector showing "LLM Hybrid". Point at the prompt version showing "v2".]**

**[Click "Find My Perfect Jobs Now!" button.]**

---

### SEGMENT 7: Running — Live Pipeline Progress (2:20 – 2:50)

**[On screen: `/running` — pipeline progress page. Three step indicators visible: Scanning Emails / Filtering Jobs / Adding to Notion. Progress bar visible at bottom.]**

> "Now watch the pipeline run in sequence. First, Agent 1 is syncing Gmail — it's fetching emails that match my sender and subject patterns from the last 72 hours. You can see it found emails. Step 2 is Agent 2 — the filter agent — extracting structured fields from each email and applying my filter criteria. Then optionally refining with the LLM. And step 3 is Agent 3 writing the filtered results directly to my Notion database. Total time: about 30 seconds."

**[Wait for the pipeline to complete. Each step should show a checkmark as it finishes. The progress bar should reach 100%.]**

**[The page will auto-navigate to `/results` when done, OR you click through manually.]**

---

### SEGMENT 8: Results — Run Summary and Job Cards (2:50 – 3:20)

**[On screen: `/results` — Results page. Summary stats at the top, then MUST_APPLY section, then MAYBE section.]**

> "Here are the results from a real run on my inbox. Let's look at the summary metrics first: emails scanned, listings detected, how many were MUST_APPLY, MAYBE, SKIP, how many were added to Notion — and importantly, whether LLM scoring was applied and what the fallback status was."

**[Move cursor to the summary stats box. Pause on: emails scanned count, MAYBE count, SKIP count, LLM applied status.]**

> "Now look at the MUST_APPLY and MAYBE listings. Each card shows company, role, location, experience requirement, deadline, and why it was rated. Let me expand one."

**[Click the expand arrow on the first MUST_APPLY or MAYBE job card. Show the reasons list. Point cursor at each reason bullet.]**

> "These reasons are generated by the scoring agent — evidence-grounded and tied directly to my filter settings. I can see exactly why something is MUST_APPLY versus MAYBE. There's also a 'View in Notion' button and a direct 'Apply Now' link to the job posting."

**[Point at the "View in Notion" button and the "Apply Now" link.]**

---

### SEGMENT 9: Notion Verification (3:20 – 3:35)

**[Switch browser tab to Notion. The job tracker database should be open with new rows visible.]**

> "Let me confirm the Notion write actually happened. Here's my Notion database — you can see the new rows that were just added, with all 16 fields populated: role, company, location, skills, status, reasons, and the direct JD link. Deduplication means running the pipeline again won't add duplicate rows."

**[Scroll the Notion table slowly to show column headers and a couple of rows. Point at the Status column showing MAYBE/MUST_APPLY values.]**

---

### SEGMENT 10: Baseline vs. Hybrid Comparison (3:35 – 4:00)

**[Switch back to the Job Unicorn browser tab. Navigate to or show a saved screenshot of the Run 1 results page alongside the current (Run 2/3) results page.]**

> "Here's the key experiment I ran to validate the system. This is Run 1 — rules-only mode, same filters, same inbox: 15 MAYBE, 0 SKIP. The deterministic rules engine correctly identified the listings as potentially relevant, but couldn't discriminate within MAYBE."

**[Point at Run 1 result showing 15 MAYBE / 0 SKIP.]**

> "Now here's Run 2 — same inbox, same filters, but with LLM hybrid mode: 13 MAYBE, 2 SKIP. The LLM caught two listings that rules let through: a 'Solutions Architect' role at Upwind Security — the word 'product' appeared in the email body, so the rules engine scored it MAYBE, but the LLM correctly read the actual job title as not a PM role — and a 'Product Marketing' role at Principal Financial Group, where the LLM identified the location and experience as mismatches. Same input, better precision."

**[Point at Run 2 result showing 13 MAYBE / 2 SKIP. Highlight the 2 SKIPs.]**

> "And Run 4 shows intent sensitivity: when I changed my target titles to 'Data,' 'Data Analyst,' 'Data Scientist,' and 'marketing,' 12 of those PM-focused listings immediately shifted to SKIP. The pipeline tracks what I'm actually looking for — it doesn't have a fixed output."

**[Show Run 4 result showing 3 MAYBE / 12 SKIP.]**

---

### SEGMENT 11: Reliability and Close (4:00 – 4:20)

**[Show Run 5 result page — the one with "LLM fallback: true" in the metadata. If possible, show the fallback indicator in the UI.]**

> "One more important thing: reliability. In Run 5, the LLM endpoint hit its rate limit and returned errors on every scoring call. The pipeline didn't crash. It didn't lose data. It automatically fell back to deterministic rules for all 15 listings and added them all to Notion — correctly. The Results page surfaced the fallback status so I could see it happened."

**[Point at the "LLM applied: No / LLM fallback: Yes" indicator in the results summary.]**

> "I evaluate this system on three axes: does it produce better output than rules alone, is it reproducible under controlled benchmark conditions, and does it stay usable when external APIs fail? The answer to all three is yes. Two to three hours of morning inbox triage reduced to about 30 seconds."

**[Pause. End recording.]**

---

## Alternate Condensed Version (If You Need Under 3 Minutes)

Cut segments 9 (Notion verification) and 10 (baseline comparison) and replace with:

> "I ran this same pipeline five times — comparing rules-only versus LLM hybrid, testing different job title filters, and deliberately triggering rate limit failures. The benchmark appendix has the full comparison. The short version: hybrid adds precision over rules alone, and the system stays reliable even when the LLM is unavailable."

This brings total runtime to approximately 2:45.

---

## On-Screen Sequence Order (Quick Reference)

| Time | Screen | Key Metric to Point At |
| --- | --- | --- |
| 0:00 | Gmail inbox | Volume of job alert emails |
| 0:30 | Landing page | Unicorn animation + 4-step "How It Works" |
| 0:55 | /setup/step1 | Sender patterns + scan window |
| 1:20 | /setup/step2 | 11 filter fields + entry level radio button |
| 1:45 | /setup/step3 | Masked token + "auto-creates DB" |
| 2:00 | /setup/step4 | Scoring mode = LLM Hybrid, Prompt = v2 |
| 2:20 | /running | Three agent steps + progress bar |
| 2:50 | /results | Summary stats, job cards, reasons |
| 3:20 | Notion | DB rows with all 16 columns |
| 3:35 | Results comparison | Run 1 (15 MAYBE) vs. Run 2 (13 MAYBE / 2 SKIP) |
| 4:00 | Results (Run 5) | LLM fallback indicator |

---

## Evaluation Line (Use Near the End)

> "I evaluate success by comparing rules-baseline versus hybrid output quality on the same inbox data, verifying reproducibility on fixed synthetic test cases, and confirming graceful fallback when the LLM endpoint is unavailable."

---

## MCP Usage Note (For Q&A / Rubric Bonus)

The project includes a **Notion MCP server** configured in `.mcp.json`. When Claude Code is open in this project, it can directly query the Notion job tracker database — read rows, verify schema, and check deduplication — without running the full pipeline.

If asked about MCP during the demo or Q&A:

> "The project has a Notion MCP server configured. In Claude Code, I can ask it to directly query my Notion database — for example, 'show me all rows added in the last run' or 'check for duplicate dedup keys' — without running the full pipeline or opening the Notion UI. It's a `.mcp.json` file at the project root using the official `@notionhq/notion-mcp-server` package."

---

## Common Recording Mistakes to Avoid

- **Scrolling too fast** — viewers cannot read job card details at normal scroll speed; pause for 2 seconds on each card
- **Showing tokens** — Notion integration tokens and Google OAuth tokens must not appear on screen
- **Cutting off the pipeline** — wait for all three agent steps to show checkmarks before moving to results
- **Skipping the reasons** — expanding a job card and reading one reason out loud is the strongest moment in the demo; do not skip it
- **Not mentioning fallback** — the LLM fallback behavior (Run 5) is directly relevant to the "system quality" rubric criteria (3 points); include it

---

## 30-Second Pitch (For Agentic Fair Live Demo)

> "Every morning, job seekers spend 2 to 3 hours sorting through inbox noise to find 5 or 6 relevant listings. Job Unicorn automates that entire loop: it scrapes your job alert emails with Gmail, filters them with AI against your exact preferences, and writes only the matching jobs to your Notion tracker — in about 30 seconds. I built it as a three-agent pipeline: Agent 1 scrapes Gmail, Agent 2 filters and scores with deterministic rules plus an LLM refinement layer, Agent 3 writes to Notion. It's live at jobpilot.vercel.app. Try it on your own inbox — it takes 4 steps to set up."
