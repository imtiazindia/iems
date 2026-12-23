# Architecture and operations

## Mumbai pilot

The browser loads Vite, React, Inter and Lucide assets from the same HTTPS origin as the API. Excel code loads on demand. Lambda serves assets and JSON requests. The single-AZ database uses 20 GiB encrypted gp3 storage. Database operation, storage, traffic, logs and requests can incur charges.

```mermaid
flowchart LR
 Web[Responsive client] -->|HTTPS| Gateway[Regional API Gateway]
 Gateway --> App[Node.js Lambda]
 App -->|TLS and application role| DB[(Private PostgreSQL 17)]
 DB --> Backup[Encrypted automated backups]
 App --> Logs[Operational logs]
```

```mermaid
erDiagram
 STUDENTS ||--|{ PROFILES : years
 STUDENTS ||--o| PEOPLE : parent
 PEOPLE ||--o{ SESSIONS : authenticates
 PEOPLE ||--o{ AUDIT : acts
 PEOPLE ||--o{ ENTRIES : writes
 PROFILES o|--o{ ENTRIES : activity
 STUDENTS ||--o{ FILES : owns
```

See server/schema.sql. Student identity persists through annual profiles. Assignments and programmes are stored on each year's profile. Entries use a logical ID with ordered revisions and JSON form fields. Goals reference baselines, sessions reference approved goals and screenings snapshot templates. Files are stored as bytea with category and year. The pilot accepts PDF, PNG or JPEG up to 2 MB. The application role can append entries and audit events. Profile edits use revision checks. The pilot serializes requests with a transaction lock and loads the assigned yearly records together. Before scaling, introduce indexed assignment joins, pagination, per-record concurrency, pooling and dedicated document storage.

## Deployment

Use PowerShell 7, AWS CLI v2 and Node 24. Confirm the target account. Use only ap-south-1. Keep tests, standby, recovery, logs, documents, inference, backups and all application data in India. Never route or replicate IEMS outside India. Keep the DPAPI-protected Windows credentials in LocalAppData/IEMS private. Do not run fresh bootstrap against an existing deployment with missing credentials.

1. Run `npm ci` and `npm test`. For a new deployment review the default VPC, database class and subnet configuration. Run `./infra/database.ps1` and wait for iems-db. Run `./infra/web.ps1` and wait for iems-web.
2. In the same private folder provide pilot.json with nine distinct four-digit strings. Order is administrator, special educator, class teacher, counsellor, resource teacher, coordinator, starting parent PIN, second class teacher and third class teacher. Reserve twelve consecutive PINs from the starting parent PIN. Only an empty database is seeded. Changes to this file do not reset existing accounts.
3. Run `./infra/release.ps1`. It builds, packages with the regional CA bundle, updates Lambda and invokes initialization with owner credentials. Ordinary requests use the application role. Keep initialization parameters and shell transcripts private. Restrict access to the Windows account, infrastructure configuration and Lambda invocation. The private launch URL is the regional endpoint followed by a slash, hash sign and invite value. Do not commit or log it.
4. For routine code updates run tests then the release script. Recheck sign-in, role boundaries, static assets, history and exports. Record the release commit. For compatible rollback, verify schema compatibility, rebuild from the last tested commit and redeploy. Keep the database intact.

## Recovery and migration

Automatic RDS backup retention is seven days. Stack removal requests a final snapshot. Operational logs are retained for 14 days. The application does not automatically purge child records.

To rehearse recovery, restore a selected point in time into a separate private encrypted instance with restricted access. Connect an isolated application using matching secrets. Compare student counts, identities, attachments, history, permissions and audit continuity. Test one write cycle. Record elapsed time and data gap. Switch the production endpoint only with owner sign-off. The automated local integration test restores a PGlite copy. A managed RDS recovery drill remains outstanding.

For migration, prepare a consistent logical PostgreSQL export, schema, file bytes and audit trail in school-controlled encrypted storage. Transfer keys through a separate approved channel. Verify row counts, files and linked records after restoration. Revoke access at exit and follow the school's agreed deletion schedule.

## School review

```mermaid
flowchart LR
 Register --> Referral --> Screening --> Baseline --> Draft --> Review
 Review -->|revise| Draft
 Review -->|approve| Intervention --> Session --> Midline --> Endline
 Midline --> Draft
 Endline --> Reports --> Promotion
 Session --> Progress
 Feedback --> Review
 Meetings --> Review
```

Start training with a shared fictional profile. Use the [IEP review guide](iep.md) to confirm the full document, its sources and the signed copy. Have an educator register a child, finish a screening and compare stages. Ask the administrator acting as HoD to return a draft, approve a corrected version and inspect the audit log. Have a teacher record classroom support. Have a parent confirm access to only their family and submit feedback. Compare dashboard totals and exports, time session entry and practise year rollover. Avoid submitting private information in public issues.

Before live records, replace the shared link and PIN scheme with individual identity verification. Complete an access and privacy review, confirm Indian data protection requirements with the school's reviewer, verify consent, establish retention and erasure procedures, scan attachments and rehearse managed database recovery. Agree on ownership, hosting access, response times, fees, release responsibilities and exit support in writing. Suggested operations include daily backup checks, monthly dependency maintenance, account review at staff changes and quarterly recovery exercises.

Separate ISP and BIP templates, bulk group entry, qualitative programme evaluations, multiple guardians per child, other languages and multiple schools are outside this pilot. Android for parents and teachers awaits approval of the web baseline.
