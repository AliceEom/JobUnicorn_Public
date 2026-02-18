# JobPilot Roadmap

## MVP (by 2/11)
- Single Google OAuth (Gmail + Calendar scopes together)
- Gmail sync (label pull), GCal events, Notion push with fallbacks (ICS/CSV/Markdown)
- Evidence-based shortlist + package generation with fabrication checks
- Demo fixtures/cache always available

## Post-MVP: n8n integration (ops automation)
- Purpose: background scheduling/trigger without touching core app stability
- Approach: n8n acts as an external worker calling our API webhooks
- Suggested webhook endpoints (to be implemented as HTTP handlers in our app):
  - `POST /api/ingest/gmailWebhook` — push new Gmail items
  - `POST /api/export/notionWebhook` — push shortlist items to Notion
  - `POST /api/export/gcalWebhook` — create calendar events
- Auth: include shared secret or signed payload in Authorization header; reject if missing
- Scheduling ideas: hourly Gmail label fetch, daily shortlist generation, daily goal event refresh

## Nice-to-have (later)
- OAuth token health checks + auto-refresh monitors
- Multi-user auth, Supabase adapter
- Analytics/usage logging
