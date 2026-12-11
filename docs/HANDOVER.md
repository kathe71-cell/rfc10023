# Handover & Operations Guide (`rfc10023.de`)

This document summarizes the automated telemetry pipelines, runner architecture, permissions, data-integrity guarantees, and external dependencies required to operate and transfer `rfc10023.de`.

---

## 1. Runner Configuration

The GitHub Actions workflow [`.github/workflows/update-adoption.yml`](../.github/workflows/update-adoption.yml) uses a hybrid runner setup with Node.js 24 (`actions/setup-node@v4`):

| Job | Runner | Schedule (UTC) | CLI Command |
|---|---|---|---|
| `domains-monitor` | `ubuntu-latest` (GitHub-hosted) | `0 5 * * *` (daily 05:00 UTC) | `node --dns-result-order=ipv4first scripts/update-adoption.mjs --source domains-monitor` |
| `forsaledns` | `[self-hosted, macOS, rfc10023]` | `30 13 * * *` (daily 13:30 UTC) | `node --dns-result-order=ipv4first scripts/update-adoption.mjs --source forsaledns` |

### Why GitHub-Hosted Runners Currently Do Not Work for ForSaleDNS
Although the underlying scripts (`scripts/update-adoption.mjs` and `scripts/import-forsaledns-history.mjs`) use only standard Node.js APIs (`node:fs`, `node:path`, `node:url`, `globalThis.fetch`) and have no macOS-specific dependencies, `https://forsaledns.net/api/v1/adoption-history` enforces a Cloudflare anti-bot challenge against GitHub-hosted datacenter IPs.

This was explicitly re-verified on `2026-12-11` via GitHub Actions Run `48790042687` (`ubuntu-latest`):
- **Observed response on `ubuntu-latest`**: `HTTP 403 Forbidden` with `server=cloudflare` and `cf-mitigated=challenge` (`<title>Just a moment...</title>`).
- **Operational policy**: `forsaledns` therefore remains on `[self-hosted, macOS, rfc10023]`. Any future migration of `forsaledns` to a GitHub-hosted runner may only take place **after** a verified successful upstream data fetch on that runner.

### Setting Up Your Own Self-Hosted Runner After Acquisition (Buyer Guide)
Because the existing runner is tied to the seller's local hardware, a new owner can attach their own self-hosted runner in a few minutes (macOS or Linux; adjust the runner label in `.github/workflows/update-adoption.yml` if using Linux):
1. Open the repository on GitHub: **Settings → Actions → Runners → New self-hosted runner**.
2. Follow GitHub's download and `./config.sh` commands on your host machine and assign the custom label **`rfc10023`** (alongside `self-hosted` and `macOS`, or update `runs-on` in `.github/workflows/update-adoption.yml` to match your OS label).
3. Install and start the runner as a background service:
   ```bash
   ./svc.sh install
   ./svc.sh start
   ```
4. Ensure Node.js 24 (or `actions/setup-node@v4` download access) is available on the host.
5. Verify via **Actions → Update RFC 10023 Adoption Data → Run workflow** (`source: forsaledns`).

### Future Alternative: Official ForSaleDNS CI Allowlisting
As a long-term alternative without a self-hosted runner, a buyer or operator may request official API/CI access or IP allowlisting from the operators of `forsaledns.net`. Only once an actual test run on `ubuntu-latest` succeeds with `HTTP 200` should `jobs.forsaledns.runs-on` be switched to `ubuntu-latest`.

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
