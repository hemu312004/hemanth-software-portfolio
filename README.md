# Hemanth Nag — full-stack developer portfolio

Digital products, built end to end. Selected full-stack projects with working browser demos and separately runnable backends.

| Project | Source | Demo |
|---|---|---|
| Netflix Clone (unofficial) | [Python + SQLite](https://github.com/hemu312004/afterglow-cinema) | [Browser-local demo](https://hemu312004.github.io/afterglow-cinema/) |
| Aerivel Studio | [FastAPI + SQLite](https://github.com/hemu312004/aerivel-store) | [Browser-local demo](https://hemu312004.github.io/aerivel-store/) |
| Ember Table | [Python + SQLite](https://github.com/hemu312004/ember-table) | [Browser-local demo](https://hemu312004.github.io/ember-table/) |
| Kiyori Atelier | [Python + SQLite](projects/kiyori-atelier/) | [Seven-language browser demo](https://hemu312004.github.io/hemanth-software-portfolio/demos/kiyori-atelier/) |

Independent AI-assisted portfolio projects; fictional demo data, not client work. Gallery imagery is credited project artwork: licensed Pexels photography for Netflix Clone and Aerivel, original synthetic imagery for Ember Table and Kiyori Atelier. These are not screenshots or real products or venues. See the photo credits in src/static/NOTICES.txt. The linked browser-local demos are deployed; the separate full-stack backends run locally and are not publicly deployed. Individual case studies describe the observed tests and remaining limits.

## Local portfolio

```bash
python3 build.py
python3 -m unittest discover -s tests -v
```

Open `dist/index.html`. The portfolio itself uses static HTML/CSS and needs no paid services or external APIs. Edit `src/projects.json` to update verified links, `src/profile.json` for the software bio, and `src/static/` for styling and credited project photography.

The editorial portfolio layout and project navigation were checked in actual Chrome at 360, 390, 430, 768, 1024, 1440 and 1920px viewport widths. The harness is not included in this repository. No native mobile-device test is claimed.
