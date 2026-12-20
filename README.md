# Identity Brief

A searchable IAM and identity security news archive with bookmarks, manual feed collection and progress updates.

Run `node build.cjs` to generate the Worker module at `dist/server/index.js`. Deploy behind an authenticated, owner-only gateway with a Cloudflare D1 binding named `DB`. The Worker creates its tables on first use. The gateway must protect all routes, including writes.

The weekday 8 a.m. Eastern collection runs in a separate Sites automation. This repository contains the application code only. The hosted database, automation and private deployment settings are managed separately.
