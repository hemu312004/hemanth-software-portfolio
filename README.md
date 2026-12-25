# Hemanth Nag — full-stack developer portfolio

From screen to server. Six selected software projects, from streaming and ecommerce to authenticated business tools and data reconciliation.

| Project | Source | Demo |
|---|---|---|
| Afterglow Cinema | [Python + SQLite](https://github.com/hemu312004/afterglow-cinema) | Local |
| Aerivel Studio | [FastAPI + SQLite](https://github.com/hemu312004/aerivel-store) | Local |
| QuoteStudio | [Python + SQLite full stack](https://github.com/hemu312004/quotestudio/tree/main/full-stack) | [Static browser edition](https://hemu312004.github.io/quotestudio/) |
| WorkflowDesk | [Node.js + SQLite full stack](https://github.com/hemu312004/workflowdesk/tree/main/full-stack) | [Static browser edition](https://hemu312004.github.io/workflowdesk/) |
| Slotwise | [Python + SQLite](https://github.com/hemu312004/slotwise) | [Public read-only showcase](https://hemu312004.github.io/slotwise/) |
| ReconcileLab | [JavaScript](https://github.com/hemu312004/reconcilelab) | [Live demo](https://hemu312004.github.io/reconcilelab/) |

Independent AI-assisted portfolio projects; fictional demo data, not client work. Afterglow and Aerivel gallery imagery is original fictional content from the actual projects; other illustrations are concept diagrams, not screenshots. Backend variants run locally unless an actual public endpoint has been verified. Individual case studies describe the observed tests and remaining limits.

## Local portfolio

```bash
python3 build.py
python3 -m unittest discover -s tests -v
```

Open `dist/index.html`. The portfolio itself uses static HTML/CSS and needs no paid services or external APIs. Edit `src/projects.json` to update verified links, `src/profile.json` for the software bio, and `src/static/` for styling and original artwork.

The cinematic portfolio layout and project navigation were checked in an actual desktop browser and within a temporary 390px responsive viewport harness. The harness is not included in this repository. No native mobile-device test is claimed.
