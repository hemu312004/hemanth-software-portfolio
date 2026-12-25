# Hemanth Nag — independent software portfolio

A software-only, accessible static website with six project cards and six dedicated case studies, clear project-readiness states, service positioning, technical background, and six verified direct software source repository links. The visual concept diagrams are original SVG illustrations, not screenshots or evidence of a live application.

## Run locally
No dependency installation or external API is required. Python 3.10+ is used only to generate the static files.

```bash
python3 build.py
python3 -m unittest discover -s tests -v
```

Open `dist/index.html` or serve `dist/` as your static directory. Relative routes work when hosted under a GitHub Pages project path.

## Update project evidence
Edit `src/projects.json`. Each entry is isolated:
- `state`: "In development", "Source ready", "Source published", "Verified" or "Live". Source published requires a verified source repository URL; a live state requires a verified HTTPS demo URL and verification date.
- `status_detail`, `summary`, `audience`, `problem`, `solution`, `features`, `stack`, `challenge`, `verification`, `scope`: factual case-study content.
- `demo_url`, `demo_verified`, `live_verified_at`: supply only after checking a functioning live site.
- `repo_url`, `repo_verified`: supply only for the correct software repository after verifying it.
- `screenshot`: use a verified media file at `src/static/assets/<file>`; set its path to `assets/<file>`, its descriptive `screenshot_alt` and `screenshot_kind` to either `browser screenshot` or `static design preview`. Media is labelled. Never substitute mockups for actual evidence.
- Regenerate with `python3 build.py` after any edits.

Edit `src/profile.json` for authorised professional contact and profile links. Missing contact details stay omitted. No contact form, analytics, trackers, third-party JS/font libraries, login, or personal-data collection. Only the six verified, direct new software project repositories appear on the portfolio.

## Deploy-ready source only
Deploy `dist/` to a free static hosting service after verifying the selected host and account access. The archive deliberately contains no hosting project identity, credential, secret, or Git remote. For ChatGPT Sites, create/retain the authorised site identity in the owning thread and configure its hosting manifest to serve `dist`. The six listed source repositories were created and checked separately; five standalone static web demos passed scoped public browser verification; Slotwise’s separate public read-only showcase is verified; its writable API remains undeployed. The portfolio itself was not published from this local staged source; the owner must personally review and reproduce the projects before showcasing their capabilities.

## Current evidence
Six software project case studies; five interactive static demos plus a distinct Slotwise read-only showcase. Their six source repositories are public and verified, and five static demos now have scoped public browser verification. Slotwise is still a local API with a separate verified public read-only showcase, not a live booking API. None is claimed as client work. The portfolio preserves item-level limits:
- Inventory CSV Cleaner: hardened CLI 9 tests; browser JavaScript port 7 test groups. Actual browser sample confirmed 11 input, 4 accepted, 7 flagged, accepted value 60.75; flagged view reviewed, native Cleaned CSV read with 4 rows and expected headers. Documented supported sample outputs are semantically parity-tested, not arbitrary malformed/Unicode inputs. Actual user-file upload and rejected CSV download still require testing.
- SalesLab: hardened CSV serialization and 7 JS logic scenarios. Actual browser showed 72 orders/$10,024.40, January filter 12/$1,160.20, native exported CSV opened with 12 records/expected headers, Reset restored 72.
- QuoteStudio: 16 automated tests; real-browser quantity/total calculation spot-check passed and restored, print/PDF not verified.
- WorkflowDesk: 15 automated tests; real-browser status/progress spot-check passed and restored, native dialogs and file operation coverage not complete.
- ReconcileLab: 14 automated tests; real-browser sample and Difference filter spot-check passed, native file picker/download not verified.
- Slotwise: 8 actual localhost HTTP/SQLite scenarios, 4 frontend logic tests, real HTTP CLI smoke. Separate static showcase displayed 7 fictional appointments in a real browser; the actual booking app browser-to-API flow and public backend remain unverified. Do not deploy its writable server without authentication and production protections.

The integrated portfolio homepage, balanced updated hero and selected demo interactions were inspected in a real managed browser. Native CSV download was additionally exercised for Inventory cleaned records and Sales January filtering. Full mobile layouts, remaining native uploads/downloads/backups, print/PDF, real booking UI and public-host tests remain pending. The managed browser capture shows actual visual evidence, but no documented screenshot-to-file export route was offered; portfolio gallery assets remain honestly labelled concept diagrams. Personal review and independent reproduction by Hemanth are also pending before client presentation. No live URL or repo URL is fabricated.

### Bundled demos
A tested source-ready static app can be copied into `src/static/demos/<name>/` and referenced with `local_demo: "demos/<name>/index.html"`. These runtime copies use relative routes, are separate from the original project repository, and are labeled bundled demonstrations, not standalone verified public deployments. Only the runtime assets necessary for the app should be copied. Test functionality and storage namespaces before publishing.

### Free static hosting (once account authorised)
- GitHub Pages: create a separate public repository for the software portfolio, commit the generated contents of `dist/` to the selected publishing location (e.g. `main` branch root, or configure a Pages workflow), enable Pages, and verify every route from the assigned free HTTPS URL. Relative paths work under a project repository subdirectory.
- Cloudflare Pages: create a free Pages project, use no custom paid domain, and upload `dist/` as the static output directory. Check current limits and verify the live URL and case-study routes before labelling them live.
- Both options require account ownership/permissions. Do not activate paid plans or commit credentials. Backend apps cannot be made into a real shared API simply by publishing their static HTML; deploy and verify the server separately, then add its actual HTTPS URL.

## Continuous integration
`.github/workflows/check.yml` contains a manual-only GitHub Actions check using a standard Linux runner, Python already available on the runner, and the same local commands. It has not run remotely. Standard GitHub-hosted runners are free in public repositories (https://docs.github.com/en/actions/concepts/billing-and-usage); if the repository is private, run CI locally unless the zero-cost limits are confirmed. No workflow automatically runs or deploys.

## Verified public static demos (2026-12-25)
- Inventory Quality Desk: https://hemu312004.github.io/inventory-quality-desk/ — sample 11/4/7 and seven-row Flagged view.
- SalesLab: https://hemu312004.github.io/saleslab-dashboard/ — 72/$10,024.40, January filter 12.
- ReconcileLab: https://hemu312004.github.io/reconcilelab/ — 13 groups, five issues, Review filter two.
- QuoteStudio: https://hemu312004.github.io/quotestudio/ — sample quantity changed from 1 to 2, total $1,843.00 to $2,650.50, then restored.
- WorkflowDesk: https://hemu312004.github.io/workflowdesk/ — 10 milestones, 30% progress, Blocked risk filter three.

The public smoke checks are limited to those actual observed flows. Slotwise’s API source-only status is retained; its public read-only showcase at https://hemu312004.github.io/slotwise/ was checked and displays seven fictional appointments, 5.5 hours, three team members. A localhost public-demo backend variant passed session-isolation tests; no endpoint is publicly deployed. No full mobile/cross-device, remaining upload, print/PDF, shared booking backend, or owner personal reproduction claim is made.
