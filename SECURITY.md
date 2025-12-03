# Security Policy

## Reporting a vulnerability

If you find a security issue in Epi-Signal, please **do not open a public
issue**. Instead, contact the maintainer privately through GitHub
([@amr1188](https://github.com/amr1188)) with:

- a description of the issue and its impact,
- steps to reproduce it,
- any suggested fix.

You can expect an acknowledgement within a few days.

## Secrets & credentials

This repository is designed to be **safe to publish**:

- No API keys, tokens, passwords or private keys are committed.
- `.env` files are ignored by Git; only `*.env.example` templates are tracked.
- Local SQLite databases, virtual environments, build output and caches are
  excluded via `.gitignore`.
- Kaggle credentials are read from the environment (`KAGGLE_USERNAME`,
  `KAGGLE_KEY`) and are optional — the ingestion pipeline falls back to a
  public CSV source when they are absent.

If you ever committed a real secret by mistake, rotate it immediately and
purge it from history (`git filter-repo` / BFG) — deleting it in a later
commit is not enough.

## Hardening already in place

| Area | Measure |
|------|---------|
| CORS | Explicit origin allow-list via `ALLOWED_ORIGINS` (defaults to local dev origins) |
| Pipeline trigger | Optional `PIPELINE_API_KEY` guard on `POST /api/pipeline/run` |
| Static file serving | Path-traversal protection on the SPA catch-all route |
| Response headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` |
| Data access | Parameterised SQLAlchemy queries (no string-built SQL) |
| Secrets | Environment variables only; nothing hard-coded |

## Deployment notes

This project is intended for educational and research use. Before exposing it
to the public internet, consider adding:

- an authentication layer for the admin/pipeline endpoints,
- rate limiting (e.g. behind a reverse proxy),
- HTTPS termination,
- a production database (PostgreSQL) with restricted credentials.
