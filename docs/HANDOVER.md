# Handover & Operations Guide (`rfc10023.de`)

This document summarizes the automated telemetry pipelines, runner architecture, permissions, data-integrity guarantees, and external dependencies required to operate and transfer `rfc10023.de` without local machine dependencies.

---

## 1. Runner Configuration

The GitHub Actions workflow [`.github/workflows/update-adoption.yml`](../.github/workflows/update-adoption.yml) runs **100% on GitHub-hosted `ubuntu-latest` runners** with Node.js 24 (`actions/setup-node@v4`):

| Job | Runner | Schedule (UTC) | CLI Command |
|---|---|---|---|
| `domains-monitor` | `ubuntu-latest` | `0 5 * * *` (daily 05:00 UTC) | `node --dns-result-order=ipv4first scripts/update-adoption.mjs --source domains-monitor` |
| `forsaledns` | `ubuntu-latest` | `30 13 * * *` (daily 13:30 UTC) | `node --dns-result-order=ipv4first scripts/update-adoption.mjs --source forsaledns` |

### Historical Note & Verified Cloudflare Blocker (ForSaleDNS)
Previously, the `forsaledns` job used `runs-on: [self-hosted, macOS, rfc10023]` because `forsaledns.net` enforced Cloudflare bot challenges against GitHub-hosted datacenter IPs (October 2026). The underlying scripts (`scripts/update-adoption.mjs` and `scripts/import-forsaledns-history.mjs`) use only standard Node.js APIs (`node:fs`, `node:path`, `node:url`, `globalThis.fetch`) and have **no macOS-specific dependencies**.

On `2026-12-11`, migrating `forsaledns` to `ubuntu-latest` was verified live on GitHub Actions (Run `48790042687`, Job `150000393273`):
- **Result**: `https://forsaledns.net/api/v1/adoption-history` still returns **`HTTP 403 Forbidden`** with `server=cloudflare` and `cf-mitigated=challenge` (`<title>Just a moment...</title>`) for GitHub-hosted runner IPs.
- **Why `ubuntu-latest` is kept for handover**: Keeping `ubuntu-latest` removes the dependency on an offline personal Mac runner (which previously left runs `queued` for up to 24 hours inside the `update-adoption` concurrency group). On `ubuntu-latest`, the job fails fast (~10 s) with a structured warning annotation, leaves all existing ForSaleDNS data and timestamps intact, and never interferes with the daily `domains-monitor` job.
- **Options for a new owner**:
  1. Request API/CI allowlisting from ForSaleDNS (`forsaledns.net`) so `ubuntu-latest` succeeds automatically without workflow changes.
  2. Run `node scripts/update-adoption.mjs --source forsaledns` manually from a non-challenged environment when updating ForSaleDNS snapshots.
  3. Optionally register your own self-hosted runner and point `jobs.forsaledns.runs-on` to it if unattended residential-IP polling is desired.

---

## 2. Automated Update Process

1. **Decoupled Cron Schedules**:
   - `domains-monitor` runs in the morning (`0 5 * * *`).
   - `forsaledns` runs in the afternoon (`30 13 * * *`), sequentially after `domains-monitor` (`needs: domains-monitor`) when both are triggered via `workflow_dispatch` with `source: all`.
2. **Manual Trigger (`workflow_dispatch`)**:
   - Navigate to **Actions → Update RFC 10023 Adoption Data → Run workflow**.
   - Select `source`: `all`, `domains-monitor`, or `forsaledns`.
3. **Concurrency & Git Safety**:
   - Protected by `concurrency: { group: update-adoption, cancel-in-progress: false }` to prevent push race conditions.
   - Commits only when tracked data files (`data/adoption-current.json`, `data/adoption-history.json`, `data/adoption-history-forsaledns.json`, `public/sitemap.xml`) actually change.
   - Pushing a data commit to `main` automatically triggers a Vercel production rebuild (SSG + API bundle).
4. **Freshness Verification**:
   - Both jobs verify that `lastSuccessfulFetch` was updated during the run and fail with an explicit annotation (`::error::`) if an upstream fetch failed.

---

## 3. Required Permissions & Secrets

- **GitHub Actions Permissions**: Minimal `contents: write` (via the built-in `GITHUB_TOKEN`).
- **Custom GitHub Secrets**: **None required** for the adoption update workflow.
- **Vercel Deployment**: Connected to the GitHub repository (`main` branch) for automatic production builds (`npm run build`). No external API keys are required for the static SSG build or the public DNS-over-HTTPS validator endpoints.

---

## 4. Handling of External Data Stagnation

The ForSaleDNS importer (`scripts/import-forsaledns-history.mjs`) strictly separates **upstream snapshot date** (`latestSnapshotDate`) from **last successful fetch timestamp** (`lastSuccessfulFetch`):

- **Case A — Fetch succeeds with a new snapshot**: Updates `data/adoption-history-forsaledns.json` (per-day upsert, sorted chronologically, zero duplicates), updates `latestSnapshotDate` and `lastSuccessfulFetch` in `data/adoption-current.json`.
- **Case B — Fetch succeeds, upstream data unchanged (stagnation)**: Preserves `latestSnapshotDate` and all historical measurements untouched (never fabricates artificial snapshots), while updating `lastSuccessfulFetch` to document that the pipeline ran cleanly and checked the upstream API.
- **Case C — Fetch fails (network error, HTTP 4xx/5xx, WAF block)**: Preserves both `latestSnapshotDate` and `lastSuccessfulFetch` unchanged and logs structured HTTP diagnostics (`status`, `server`, `cf-ray`, `cf-mitigated`, `retry-after`).

Domains Monitor (`data/adoption-history.json`) and ForSaleDNS (`data/adoption-history-forsaledns.json`) are strictly isolated to prevent methodological cross-contamination.

---

## 5. Remaining External Dependencies

| Dependency | Purpose | Failure Impact |
|---|---|---|
| `https://domains-monitor.com/for-sale-domains/` | Daily Domains Monitor `_for-sale` dataset count | `domains-monitor` job fails freshness check; existing data preserved |
| `https://forsaledns.net/api/v1/adoption-history` | Daily ForSaleDNS RFC 10023 adoption history API | `forsaledns` job fails freshness check; existing data preserved. Note: Protected by Cloudflare; if Cloudflare re-enables strict datacenter IP blocks on GitHub-hosted runners, HTTP 403/challenge diagnostics will appear in Actions logs |
| Cloudflare (`1.1.1.1`) & Google (`8.8.8.8`) DoH | Live DNS-over-HTTPS validation in `/validator` and `/api/v1/validate` | Client/API fallback between resolvers |
| Vercel Hosting & `@vercel/analytics` | Static SSG hosting, serverless API functions (`/api/lookup`, `/api/v1/validate`), privacy-friendly analytics | Hosting/deployment layer |
| `src/config/projectSale.ts` | Bilingual `ProjectSaleBanner` (DE/EN) above navigation | Set `enabled: false` after transfer to remove banner markup completely |
