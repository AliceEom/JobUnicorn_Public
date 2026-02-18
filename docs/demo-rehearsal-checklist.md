# Job Unicorn MVP Demo Rehearsal Checklist

## 1) Landing
- Open `/`
- Confirm hero + unicorn + `Get Started` button
- Click `Get Started (Free!)`

## 2) Setup Step 1 (Email)
- (Optional) Click `Connect Gmail with Google OAuth`
- Confirm return query `?gmail=connected` if OAuth succeeds
- Check sender patterns include LinkedIn/Indeed defaults
- Click `Next Step`

## 3) Setup Step 2 (Filters)
- Confirm role/exclude/location/experience fields are editable
- Keep at least one role keyword and one location
- Click `Next Step`

## 4) Setup Step 3 (Notion)
- Paste Notion token
- If you have parent page id: click `Create Template Notion DB`
- Or paste existing DB id and click `Connect Notion`
- Confirm status shows connected
- Click `Next Step`

## 5) Setup Step 4 (Review)
- Confirm email/filter/notion summary is shown
- Click `Find My Perfect Jobs Now!`

## 6) Running screen
- Confirm 3 stages render:
  - Scanning emails
  - Filtering jobs
  - Adding to Notion
- Wait for auto redirect to `/results`

## 7) Results screen
- Confirm summary cards: scanned/matched/added
- Confirm sections: MUST_APPLY / MAYBE / SKIP
- Confirm Missing fields badge appears where data is absent
- Click `Open All in Notion` (if real DB connected)
- Click `Download CSV` fallback works

## 8) Failure-path sanity (must still complete)
- Remove/clear Gmail cookie or OAuth token and rerun
  - Expected: demo fallback, still reaches results
- Use invalid Notion token and rerun
  - Expected: CSV/Markdown fallback, still reaches results

