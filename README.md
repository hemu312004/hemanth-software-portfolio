# Hemanth Nag — full-stack developer portfolio

From screen to server. Two selected full-stack applications: a streaming platform and an ecommerce storefront.

| Project | Source | Demo |
|---|---|---|
| Netflix Clone (unofficial) | [Python + SQLite](https://github.com/hemu312004/afterglow-cinema) | [Browser-local demo](https://hemu312004.github.io/afterglow-cinema/) |
| Aerivel Studio | [FastAPI + SQLite](https://github.com/hemu312004/aerivel-store) | [Browser-local demo](https://hemu312004.github.io/aerivel-store/) |

Independent AI-assisted portfolio projects; fictional demo data, not client work. Gallery imagery is credited Pexels photography used in the actual project editions, not screenshots or real merchandise. See the photo credits in src/static/NOTICES.txt. Both public browser-local demos are live and verified; the separate full-stack backends run locally and are not publicly deployed. Individual case studies describe the observed tests and remaining limits.

## Local portfolio

```bash
python3 build.py
python3 -m unittest discover -s tests -v
```

Open `dist/index.html`. The portfolio itself uses static HTML/CSS and needs no paid services or external APIs. Edit `src/projects.json` to update verified links, `src/profile.json` for the software bio, and `src/static/` for styling and credited project photography.

The cinematic portfolio layout and project navigation were checked in an actual desktop browser and within a temporary 390px responsive viewport harness. The harness is not included in this repository. No native mobile-device test is claimed.
