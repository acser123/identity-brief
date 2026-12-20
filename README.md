# Identity Brief

A searchable IAM and identity security news archive with bookmarks, manual feed collection and progress updates.

Run `node build.cjs` to generate the Worker module at `dist/server/index.js`. Deploy behind an authenticated, owner-only gateway with a Cloudflare D1 binding named `DB`. The Worker creates its tables on first use. The gateway must protect all routes, including writes.

The weekday 8 a.m. Eastern collection runs in a separate Sites automation. This repository contains the application code only. The hosted database, automation and private deployment settings are managed separately.

The Trends view ranks coverage over 30 days. The archive accepts product announcements from Signal Monitor and tracks IAM mergers and acquisitions. A clean checkout starts without private records. An optional local `initial-signals.json` contains rows of [id, day, serialized story] and is embedded in the build when present. Keep seeded builds private.

## Historical trends

Open `#trends-both`, `#trends-2025` or `#trends-2026` to compare coverage. The default `#trends` view retains the rolling 30-day window. An optional private `history.json` contains arrays of [ISO date, headline, source, HTTPS URL, optional monitor record ID, optional topic]. The build embeds these records in the authenticated Worker. The historical index is separate from daily editions and combines with them for ranking. Use the CISA catalog addition date for KEV entries. Coverage reflects the accessible publisher archives and topic pages sampled, with uneven coverage by publisher.
