# Reconcile — TFS to Jira

An explainable, local-first workspace for discovering TFS export data, reconciling it against Jira, and preparing safe cleanup proposals.

## Current status

The current release is a polished product prototype with synthetic data. It does not yet import production exports or connect to Jira. See [the production roadmap](docs/PRODUCTION_ROADMAP.md) for the planned implementation sequence and [the original product specification](docs/ORIGINAL_PRODUCT_SPEC.md) for full requirements.

## Run locally

```bash
npm install
npm run dev
```

## Production principles

- Local source data is the source of truth.
- Every migration and duplicate classification must be explainable.
- False positives are more harmful than false negatives.
- The product must never automatically delete Jira data.
- Jira credentials are server-side only and never committed.

## Next milestone

Implement local folder discovery and streaming SQLite ingestion before connecting Jira.
