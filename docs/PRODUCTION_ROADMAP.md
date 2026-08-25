# Production roadmap

## What is live now

The deployed site is an interaction-ready product prototype. It demonstrates the reconciliation workflow with synthetic data, evidence language, review queues, source health, JQL helpers, and a no-auto-delete safety posture.

It does **not** yet import folders, persist records, contact Jira, or execute cleanup actions.

## Target architecture

Use a local-first desktop or localhost service architecture:

```text
TFS folders ──> discovery worker ──> normalization/indexing ──> SQLite
                                                         │
Jira API ─────> sync worker ────────────────────────────┤
                                                         ▼
                                             matching + evidence engine
                                                         ▼
                                          review UI / reports / JQL proposals
```

The browser should read paginated summaries from a local API, never hold entire exports in React state. Raw source records remain on disk with their lineage. Sensitive Jira tokens stay server-side in OS credential storage or encrypted local storage.

## Delivery phases

### Phase 1 — Local source discovery and durable workspace

- [ ] Select multiple TFS export folders without copying them.
- [ ] Recursively discover JSON files; fingerprint each file by path, size, modified time, content hash, and schema shape.
- [ ] Stream-parse JSON arrays and normalize flexible field names into SQLite while keeping raw JSON and file lineage.
- [ ] Persist workspace metadata and resume the last workspace after refresh.
- [ ] Add source-health, validation, quarantine, and incremental rescan screens.
- [ ] Support synthetic sample data as a separate optional workspace.

**Definition of done:** 250,000 source records can be indexed incrementally, queried with virtualized tables, and survive application restart.

### Phase 2 — Secure Jira sync

- [ ] Add Jira Cloud / Server connection settings, scoped project selection, and connectivity diagnostics.
- [ ] Save tokens outside browser storage; never send them to client components.
- [ ] Pull Jira data in pages with change cursors and rate-limit handling.
- [ ] Normalize Jira issue, labels, fields, comments, links, and attachment metadata into local tables.
- [ ] Record sync timestamps, API errors, and partial-sync state.

**Definition of done:** a user can resume an interrupted sync and see precisely what was included in each reconciliation run.

### Phase 3 — Explainable reconciliation engine

- [ ] Learn migration signatures per source/project: TFS labels, descriptions, custom fields, timestamps, authors, and import conventions.
- [ ] Resolve exact identifiers before fuzzy comparison.
- [ ] Score migration likelihood, source identity, duplicate likelihood, and keeper recommendation as independent classifications.
- [ ] Store feature-level evidence and counter-evidence for every score.
- [ ] Support manual overrides, mappings, project-specific rules, and confidence thresholds.
- [ ] Detect missing identifiers without treating them as proof of native Jira origin.

**Definition of done:** every candidate result can show why it was suggested, which signals disagree, and how to reproduce it.

### Phase 4 — Review and safe cleanup preparation

- [ ] Build virtualized reconciliation tables with filtering, sorting, saved views, bulk review—not bulk deletion.
- [ ] Add side-by-side evidence comparison and keeper explanations.
- [ ] Generate JQL and CSV/JSON review reports.
- [ ] Add optional, explicit cleanup plans: label repair, link proposal, merge recommendation, or archive candidate.
- [ ] Add approval gates, audit logs, dry-run output, undo-oriented records, and export before any Jira write capability.

**Definition of done:** no write reaches Jira without an explicit user review step and a durable audit entry.

### Phase 5 — Operational hardening

- [ ] Fixture-based parser tests for different historical TFS shapes.
- [ ] Matching-engine evaluation corpus and regression tests.
- [ ] Load tests at 250,000 records and observability for worker failures.
- [ ] Encrypted backups, workspace export/import, and recovery procedures.
- [ ] Role-aware access policy if the tool becomes team-shared.

## Pending decisions from the business owner

1. Is the target Jira Cloud, Jira Data Center, or both?
2. Which Jira projects and issue types are in scope for the first migration wave?
3. Are historical TFS attachment binaries needed, or only metadata and links?
4. Which actions, if any, may eventually be executed in Jira after review?
5. What retention and encryption policy applies to local copies of Jira data?

## Recommended next implementation slice

Start with Phase 1: build the workspace selector, recursive JSON discovery, streaming import worker, SQLite schema, and paginated source browser. This creates trustworthy data lineage before adding Jira credentials or duplicate logic.
