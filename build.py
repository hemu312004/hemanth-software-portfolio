"""Generate a dependency-free static portfolio. Run from the repository directory."""
from __future__ import annotations
import html
from datetime import datetime
import json
import re
import shutil
from pathlib import Path
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parent
SRC=ROOT/"src"
DIST=ROOT/"dist"
STATES={"Source published":"ready","Source ready":"ready","In development":"pending","Live":"ready","Verified":"ready"}
def e(value):
    return html.escape(str(value),quote=True)
def display_date(value):
    return datetime.fromisoformat(value.replace("Z","+00:00")).strftime("%d %B %Y").lstrip("0")
def link_url(url):
    if not isinstance(url,str):
        raise ValueError("Expected a URL string")
    parsed=urlparse(url)
    if parsed.scheme!="https" or not parsed.netloc or parsed.username or parsed.password:
        raise ValueError("External URLs must use HTTPS and cannot carry credentials")
    return e(url)
def validate(project, profile):
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",project["slug"]):
        raise ValueError("Invalid project slug")
    if project["state"] not in STATES:
        raise ValueError("Invalid project state")
    if project.get("demo_url"):
        link_url(project["demo_url"])
        if not project.get("demo_verified") or not project.get("live_verified_at"):
            raise ValueError("Demo link must be verified before publication")
    if project.get("variant_url"):
        link_url(project["variant_url"])
        if project.get("variant_verified") is not True:
            raise ValueError("Full-stack variant source link must be verified")
    if project.get("artwork"):
        art=project["artwork"]
        alt=project.get("artwork_alt") or []
        if len(art)!=3 or len(alt)!=3 or any(not x for x in alt):
            raise ValueError("Three original artwork images require descriptive alt text")
        for asset in art:
            if not re.fullmatch(r"assets/artwork/[a-z0-9][a-z0-9._-]*\.(?:jpg|jpeg|png|svg|webp)",asset):
                raise ValueError("Artwork must be an original bundled local image")
            if not (SRC/"static"/asset).is_file():
                raise ValueError("Original artwork file missing")
    if project.get("showcase_url"):
        link_url(project["showcase_url"])
        if project.get("showcase_verified") is not True or not project.get("showcase_verified_at"):
            raise ValueError("Public showcase requires verification evidence")
    if project.get("repo_url"):
        link_url(project["repo_url"])
        if project.get("repo_verified") is not True:
            raise ValueError("Repository link must be verified before publication")
    if project["state"]=="Source published" and not (project.get("repo_url") and project.get("repo_verified") is True):
        raise ValueError("Source published state requires verified source URL")
    if project["state"]=="Live" and not project.get("demo_url"):
        raise ValueError("Live state requires verified demo URL")
    if project.get("local_demo"):
        if not re.fullmatch(r"demos/[a-z0-9]+(?:-[a-z0-9]+)*/index\.html",project["local_demo"]):
            raise ValueError("Bundled demo must use a safe relative route")
        if not (SRC/"static"/project["local_demo"]).is_file():
            raise ValueError("Missing bundled demo entry point")
    if project.get("screenshot"):
        file=project["screenshot"]
        if not re.fullmatch(r"assets/[a-z0-9][a-z0-9._-]*\.(?:png|jpg|jpeg|webp|svg)",file):
            raise ValueError("Keep media under assets/ with a safe file name")
        if not (SRC/"static"/file).is_file():
            raise ValueError(f"Missing media for {project['slug']}")
        if not project.get("screenshot_alt") or project.get("screenshot_kind") not in {"browser screenshot","static design preview"}:
            raise ValueError("Media requires descriptive alt and provenance label")
    return project
def read_metadata():
    profile=json.loads((SRC/"profile.json").read_text())
    projects=json.loads((SRC/"projects.json").read_text())
    if len(projects)!=6 or len({p["slug"] for p in projects})!=len(projects):
        raise ValueError("Expected six distinct software portfolio projects")
    for p in projects:
        validate(p,profile)
    for field in ("contact_url","github_profile","linkedin_profile"):
        if profile.get(field):
            link_url(profile[field])
    if profile.get("contact_email") and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",profile["contact_email"]):
        raise ValueError("Invalid public contact email")
    for item in profile["earlier_work"]:
        link_url(item["url"])
    return profile,projects
def logo(base):
    return f'<a class="brand" href="{base}index.html"><img src="{base}assets/mark.svg" class="brand-mark" alt="" width="40" height="40"><span class="brand-text">Hemanth Nag<small>Software developer</small></span></a>'
def header(base):
    return f'<a class="skip-link" href="#main">Skip to content</a><header class="site-header"><div class="container header-inner">{logo(base)}<nav class="nav" aria-label="Primary"><a href="{base}index.html#work">Work</a><a href="{base}index.html#services">Services</a><a href="{base}index.html#about">About</a><a href="{base}index.html#contact">Explore</a></nav></div></header>'
def footer(base):
    return f'<footer class="site-footer"><div class="container footer-inner"><span>© Hemanth Nag · Independent software portfolio</span><a href="{base}index.html#top">Back to top</a></div></footer>'
def document(title,desc,content,base=""):
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><meta name="theme-color" content="#0b0d14"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><link rel="icon" type="image/svg+xml" href="{base}assets/mark.svg"><link rel="stylesheet" href="{base}assets/cinematic-v2.css"></head><body id="top">{header(base)}{content}{footer(base)}</body></html>"""
def diagram(slug):
    diagrams={
      "inventory-csv-cleaner":'<rect x="24" y="47" width="83" height="108" rx="8" fill="#fff" stroke="#b0c9ee" stroke-width="2"/><path d="M39 67h51M39 82h51M39 97h51M39 112h51M39 127h34" stroke="#7597d0" stroke-width="4" stroke-linecap="round"/><path d="M108 101h50m-15-12 15 12-15 12" fill="none" stroke="#1e57d2" stroke-width="3"/><rect x="173" y="70" width="64" height="64" rx="14" fill="#20385f"/><path d="m189 102 9 9 23-23" fill="none" stroke="#a8d9c8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M238 102h35V56h29m-29 46v46h29" stroke="#1e57d2" stroke-width="3" fill="none"/><rect x="302" y="32" width="94" height="58" rx="8" fill="#fff" stroke="#b0c9ee" stroke-width="2"/><rect x="302" y="120" width="94" height="58" rx="8" fill="#fff" stroke="#b0c9ee" stroke-width="2"/><path d="M317 51h55M317 66h43M317 139h55M317 154h43" stroke="#7597d0" stroke-width="4" stroke-linecap="round"/><text x="65" y="180" text-anchor="middle">CSV</text><text x="205" y="155" text-anchor="middle">Validate</text><text x="349" y="19" text-anchor="middle">Clean</text><text x="349" y="200" text-anchor="middle">Review</text>',
      "sales-analytics-dashboard":'<path d="M30 152h356" stroke="#a7b9d2" stroke-width="1.5"/><path d="M30 52h356M30 101h356" stroke="#c4d2e6" stroke-width="1" stroke-dasharray="4 6"/><rect x="48" y="94" width="32" height="58" rx="4" fill="#89abe7"/><rect x="100" y="75" width="32" height="77" rx="4" fill="#89abe7"/><rect x="152" y="115" width="32" height="37" rx="4" fill="#89abe7"/><rect x="204" y="63" width="32" height="89" rx="4" fill="#89abe7"/><rect x="256" y="49" width="32" height="103" rx="4" fill="#89abe7"/><rect x="308" y="34" width="32" height="118" rx="4" fill="#1e57d2"/><path d="M64 77l52-21 52 25 52-34 52-9 52-19" stroke="#223d6e" stroke-width="3" fill="none" stroke-linejoin="round"/><text x="210" y="183" text-anchor="middle">Measure · Filter · Export</text>',
      "quotestudio":'<rect x="115" y="17" width="188" height="173" rx="10" fill="#fff" stroke="#a7b9d2" stroke-width="2"/><path d="M137 43h94M137 71h142M137 95h142M137 119h142M137 143h142" stroke="#94add5" stroke-width="5" stroke-linecap="round"/><rect x="215" y="157" width="63" height="16" rx="3" fill="#1e57d2"/><rect x="129" y="156" width="48" height="8" rx="3" fill="#b4c6e2"/>',
      "workflowdesk":'<g fill="#fff" stroke="#aac0e1" stroke-width="2"><rect x="37" y="36" width="104" height="145" rx="10"/><rect x="157" y="36" width="104" height="145" rx="10"/><rect x="277" y="36" width="104" height="145" rx="10"/></g><g fill="#b2c7ea"><rect x="50" y="52" width="76" height="10" rx="3"/><rect x="170" y="52" width="76" height="10" rx="3"/><rect x="290" y="52" width="76" height="10" rx="3"/></g><g fill="#e5edfa"><rect x="50" y="76" width="76" height="36" rx="4"/><rect x="50" y="121" width="76" height="36" rx="4"/><rect x="170" y="76" width="76" height="36" rx="4"/></g><rect x="290" y="76" width="76" height="36" rx="4" fill="#87baa9"/><path d="m312 93 10 8 20-16" stroke="#19513e" fill="none" stroke-width="3"/>',
      "reconcilelab":'<rect x="22" y="34" width="126" height="138" rx="8" fill="#fff" stroke="#a7b9d2" stroke-width="2"/><rect x="270" y="34" width="126" height="138" rx="8" fill="#fff" stroke="#a7b9d2" stroke-width="2"/><g stroke="#8ba9d9" stroke-width="5" stroke-linecap="round"><path d="M40 61h90M40 83h90M40 105h90M40 127h90M40 149h90M287 61h90M287 83h90M287 105h90M287 127h90M287 149h90"/></g><path d="M149 65h113M149 87l113 41M149 128l113-41M149 150h113" fill="none" stroke="#2f68d6" stroke-width="2" stroke-linecap="round"/><circle cx="209" cy="105" r="24" fill="#1f3c70"/><path d="m199 104 7 7 13-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
      "appointment-booking-api":'<rect x="36" y="33" width="148" height="145" rx="8" fill="#fff" stroke="#a7b9d2" stroke-width="2"/><path d="M36 68h148M65 68v110M95 68v110M125 68v110M155 68v110M36 94h148M36 122h148M36 150h148" stroke="#b4c6e2" stroke-width="1.5"/><rect x="96" y="95" width="28" height="26" fill="#1e57d2"/><path d="M191 104h51" stroke="#1e57d2" stroke-width="3"/><rect x="246" y="42" width="136" height="124" rx="8" fill="#20385f"/><text x="266" y="82" fill="#cde0ff" style="font-size:16px">GET</text><text x="266" y="106" fill="#cde0ff" style="font-size:16px">POST</text><path d="M264 136h90" stroke="#78b7a3" stroke-width="4" stroke-linecap="round"/>'
    }
    return f'<svg viewBox="0 0 420 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="font:600 12px ui-sans-serif,system-ui;fill:#405478">{diagrams[slug]}</svg>'
def media(p,base):
    art=p.get("artwork")
    if art:
        pictures=[f'<img src="{base}{e(path)}" alt="{e(alt)}" loading="lazy">' for path,alt in zip(art,p["artwork_alt"])]
        kind="cinema-art" if p["slug"]=="afterglow-cinema" else "commerce-art"
        label="Original fictional title artwork" if kind=="cinema-art" else "Original fictional product artwork"
        return f'<div class="project-media flagship-art {kind}"><div class="art-main">{pictures[0]}</div><div class="art-pair">{pictures[1]}{pictures[2]}</div><span class="media-note">{e(label)}</span></div>'
    if p.get("screenshot"):
        return f'<div class="project-media image"><img src="{base}{e(p["screenshot"])}" alt="{e(p["screenshot_alt"])}" loading="lazy"><span class="media-note">{e(p["screenshot_kind"])}</span></div>'
    return f'<div class="project-media art-{e(p["slug"])}">{diagram(p["slug"])}<span class="media-note">Concept diagram</span></div>'
def chips(p):
    return f'<ul class="tech-list" aria-label="Technologies used">{"".join(f"<li>{e(x)}</li>" for x in p["stack"])}</ul>' if p["stack"] else ""
def badges(p):
    state="Static demo" if p.get("variant_url") and p.get("demo_url") else ("Read-only showcase" if p.get("showcase_url") else p["state"])
    return f'<span class="category">{e(p["category"])}</span><span class="status {STATES[p["state"]]}">{e(state)}</span>'
def verified_links(p, base=""):
    a=[]
    if p.get("variant_url"):
        a.append(f'<a class="work-action" href="{link_url(p["variant_url"])}">Full-stack code</a>')
    elif p.get("repo_url"):
        a.append(f'<a class="work-action" href="{link_url(p["repo_url"])}">Source code</a>')
    if p.get("demo_url"):
        a.append(f'<a href="{link_url(p["demo_url"])}">{e(p.get("demo_label") or "Live demo")}</a>')
    if p.get("showcase_url"):
        a.append(f'<a href="{link_url(p["showcase_url"])}">Read-only showcase</a>')
    if p.get("local_demo") and not (p.get("demo_url") or p.get("showcase_url")):
        a.append(f'<a href="{base}{e(p["local_demo"])}">Local demo</a>')
    return "".join(a)
def card(p, featured=False):
    return f'<article class="project-card{" featured" if featured else ""}">{media(p,"")}<div class="card-body"><div class="card-top">{badges(p)}</div><div><h3>{e(p["title"])}</h3><p>{e(p["summary"])}</p></div>{chips(p)}<div class="project-proof"><span>{e(p.get("proof_label") or "Verification")}</span><strong>{e(p["status_detail"])}</strong></div><div class="card-links">{verified_links(p)}<a href="projects/{e(p["slug"])}.html" aria-label="Read case study: {e(p["title"])}">Case study</a></div></div></article>'
def contact_actions(profile):
    links=[]
    if profile.get("contact_url") and profile.get("contact_label"):
        links.append(f'<a class="button primary" href="{link_url(profile["contact_url"])}">{e(profile["contact_label"])}</a>')
    if profile.get("contact_email"):
        links.append(f'<a class="button primary" href="mailto:{e(profile["contact_email"])}">Email Hemanth</a>')
    for field,label in (("github_profile","GitHub"),("linkedin_profile","LinkedIn")):
        if profile.get(field):
            links.append(f'<a class="button secondary" href="{link_url(profile[field])}">{label}</a>')
    if not links:
        links.append('<a class="button secondary" href="#work">Explore my work</a>')
    return "".join(links)
def home(profile,projects):
    return f'''<main id="main">
<section class="hero" aria-labelledby="hero-heading"><div class="container hero-grid"><div class="hero-content"><p class="overline"><span class="status-light"></span>{e(profile["name"])} · {e(profile["location"])}</p><h1 id="hero-heading">From screen <span>to server.</span></h1><p class="hero-lead">{e(profile["summary"])}</p><div class="button-row"><a class="button primary" href="#work">Explore the work</a><a class="button secondary" href="#about">About me</a></div><div class="hero-tech" aria-label="Technical focus"><span>Front end</span><span>APIs</span><span>Databases</span></div></div>
<aside class="hero-aside" aria-label="Full-stack development focus"><div class="stack-visual"><div class="stack-window one"><div class="window-chrome"><i></i><i></i><i></i><span>interface</span></div><div class="window-content"><div class="wire-frame"><div></div><div></div><div></div></div><div class="mini-chart"><b></b><b></b><b></b><b></b></div></div></div><div class="stack-window two"><div class="window-chrome"><i></i><i></i><i></i><span>api</span></div><div class="code-lines"><span>GET /api/catalog</span><em>200 OK</em><span>POST /api/watchlist</span><em>200 OK</em></div></div><div class="stack-window three"><div class="window-chrome"><i></i><i></i><i></i><span>data</span></div><div class="db-lines"><span>users</span><span>sessions</span><span>records</span><svg viewBox="0 0 64 54" aria-hidden="true"><ellipse cx="32" cy="12" rx="23" ry="8"/><path d="M9 12v28c0 4 10 8 23 8s23-4 23-8V12M9 26c0 4 10 8 23 8s23-4 23-8"/></svg></div></div></div><p class="visual-label">Architecture illustration · UI / API / data</p></aside></div></section>
<section id="work" class="section projects-section"><div class="container"><div class="section-heading"><div><p class="overline">Portfolio</p><h2>Selected work.</h2></div><p>Streaming, ecommerce and business tools with real application logic and documented verification.</p></div><div class="featured-grid">{''.join(card(p,True) for p in projects[:2])}</div><h3 class="collection-heading">More applications</h3><div class="project-grid">{''.join(card(p) for p in projects[2:])}</div><p class="project-note">Independent AI-assisted portfolio projects; fictional demo data, not client work. Artwork and concept diagrams are not screenshots.</p></div></section>
<section id="services" class="section services-section"><div class="container split"><div><p class="overline">Technical direction</p><h2>Full-stack, end to end.</h2><p class="muted">Interfaces that connect to real backend behavior.</p></div><div class="service-list"><article class="service"><div><h3>Responsive front ends</h3></div><p>Clear layouts, meaningful interactions, accessible controls and understandable application states.</p></article><article class="service"><div><h3>APIs and data</h3></div><p>REST interfaces, authentication and persistence, validation, and transaction-safe application rules.</p></article><article class="service"><div><h3>Business utilities</h3></div><p>Workflows for product catalogs, schedules, quotation management, and record reconciliation.</p></article></div></div></section>
<section id="about" class="section"><div class="container"><div class="section-heading"><div><p class="overline">About</p><h2>Hi, I’m Hemanth.</h2></div></div><div class="about-grid"><article class="panel"><h3>Background</h3><p>{e(profile["about"])}</p><p>{e(profile["approach"])}</p><div class="edu"><strong>{e(profile["education"])}</strong><span>CGPA: {e(profile["cgpa"])}</span></div></article><article class="panel"><h3>Technical background</h3><ul class="skills"><li><strong>Languages</strong><span>Python, Java, C, JavaScript</span></li><li><strong>Web applications</strong><span>HTML, CSS, responsive interfaces, API workflows</span></li><li><strong>Portfolio technologies</strong><span>FastAPI, Node.js, SQLite, REST</span></li><li><strong>Development tools</strong><span>Git, GitHub, VS Code, Eclipse</span></li></ul></article></div></div></section>
<section id="contact" class="section contact"><div class="container contact-grid"><div><p class="overline">Explore</p><h2>Take a look<br>under the hood.</h2><p>Read the case studies and source; run the documented full-stack demos locally or explore the separately verified online versions.</p></div><div class="contact-actions">{contact_actions(profile)}</div></div></section>
</main>'''
def detail(p,profile):
    links=[]
    if p.get("variant_url"):
        links.append(f'<a class="button primary" href="{link_url(p["variant_url"])}">Full-stack source</a>')
    if p.get("repo_url"):
        links.append(f'<a class="button {"secondary" if p.get("variant_url") else "primary"}" href="{link_url(p["repo_url"])}">{"Original source" if p.get("variant_url") else "Source code"}</a>')
    if p.get("demo_url"):
        links.append(f'<a class="button secondary" href="{link_url(p["demo_url"])}">{e(p.get("demo_label") or "Open live demo")}</a>')
    if p.get("showcase_url"):
        links.append(f'<a class="button secondary" href="{link_url(p["showcase_url"])}">Public read-only showcase</a>')
    if p.get("local_demo"):
        links.append(f'<a class="text-link" href="../{e(p["local_demo"])}">Bundled static demo</a>')
    run=f'<p class="local-run"><strong>Local setup:</strong> {e(p["local_setup"])}</p>' if p.get("local_setup") else ""
    variant=f'<article class="panel detail-wide"><p class="overline">Backend edition</p><h2>Full-stack implementation</h2><p>{e(p["variant_summary"])}</p><p>{e(p["variant_verification"])}</p><p><strong>Availability:</strong> {e(p["variant_scope"])}</p><a class="text-link" href="{link_url(p["variant_url"])}">Read local setup in source</a></article>' if p.get("variant_url") else ""
    date="<p>Public demo checked "+e(display_date(p["live_verified_at"]))+".</p>" if p.get("live_verified_at") else ("<p>Public showcase checked "+e(display_date(p["showcase_verified_at"]))+".</p>" if p.get("showcase_verified_at") else "")
    return f'''<main id="main"><section class="detail-hero"><div class="container"><nav class="crumb" aria-label="Breadcrumb"><a href="../index.html#work">Projects</a> / <span aria-current="page">{e(p["title"])}</span></nav><div class="detail-grid"><div><div class="detail-top">{badges(p)}</div><h1>{e(p["title"])}</h1><p class="detail-summary">{e(p["summary"])}</p><p class="detail-status">{e(p["status_detail"])}</p>{chips(p)}{f'<div class="detail-links">{"".join(links)}</div>' if links else ''}{run}</div>{media(p,"../")}</div></div></section><section class="detail-main" aria-label="Case study details"><div class="container"><div class="detail-panels"><article class="panel"><h2>The problem</h2><p><strong>For:</strong> {e(p["audience"])}</p><p>{e(p["problem"])}</p></article><article class="panel"><h2>Solution</h2><p>{e(p["solution"])}</p></article><article class="panel"><h2>What it does</h2><ul>{"".join(f"<li>{e(f)}</li>" for f in p["features"])}</ul></article><article class="panel"><h2>Technical detail</h2><p>{e(p["challenge"])}</p></article></div><article class="panel detail-wide"><h2>Testing</h2><p>{e(p["verification"])}</p><div class="scope"><p><strong>Limits.</strong> {e(p["scope"])}</p>{date}</div></article><p class="project-note">Independent AI-assisted portfolio projects; fictional demo data, not client work.</p><div class="detail-bottom"><a class="button secondary" href="../index.html#work">All project case studies</a></div></div></section></main>'''
def main():
    profile,projects=read_metadata()
    (DIST/"assets").mkdir(parents=True,exist_ok=True)
    (DIST/"projects").mkdir(parents=True,exist_ok=True)
    shutil.copytree(SRC/"static",DIST,dirs_exist_ok=True)
    (DIST/"index.html").write_text(document("Hemanth Nag | Software developer",profile["summary"],home(profile,projects)),encoding="utf-8")
    for p in projects:
        (DIST/"projects"/f'{p["slug"]}.html').write_text(document(p["title"]+" | Hemanth Nag",p["summary"],detail(p,profile),"../"),encoding="utf-8")
    print("Built index.html + six project pages")
if __name__=="__main__":
    main()
