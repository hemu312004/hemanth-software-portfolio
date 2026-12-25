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
            raise ValueError("Three project artwork images require descriptive alt text")
        for asset in art:
            if not re.fullmatch(r"assets/artwork/[a-z0-9][a-z0-9._-]*\.(?:jpg|jpeg|png|svg|webp)",asset):
                raise ValueError("Artwork must be a bundled local image")
            if not (SRC/"static"/asset).is_file():
                raise ValueError("Project artwork file missing")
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
    if not 2<=len(projects)<=4 or len({p["slug"] for p in projects})!=len(projects):
        raise ValueError("Expected two to four distinct software portfolio projects")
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
    return f'<a class="brand" href="{base}index.html"><img src="{base}assets/mark.svg?v=20261225e" class="brand-mark" alt="" width="40" height="40"><span class="brand-text">Hemanth Nag<small>Engineer · Japan</small></span></a>'
def header(base):
    return f'<a class="skip-link" href="#main">Skip to content</a><header class="site-header"><div class="container header-inner">{logo(base)}<nav class="nav" aria-label="Primary"><a href="{base}index.html#work">Work</a><a href="{base}index.html#services">Services</a><a href="{base}index.html#about">About</a><a href="{base}index.html#contact">Contact</a></nav><label class="language-switch"><span aria-hidden="true">◎</span><select id="portfolio-language" aria-label="Website language"><option value="en">English</option><option value="ja">日本語</option><option value="de">Deutsch</option><option value="fr">Français</option><option value="zh">简体中文</option><option value="ko">한국어</option><option value="es">Español</option></select></label></div></header>'
def footer(base):
    return f'<footer class="site-footer"><div class="container footer-inner"><span>© Hemanth Nag · Independent software portfolio</span><a href="{base}index.html#top">Back to top</a></div></footer>'
def document(title,desc,content,base=""):
    return f"""<!doctype html>
<html lang="en" translate="no"><head><meta name="google" content="notranslate"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><meta name="theme-color" content="#f5f3ed"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><link rel="icon" type="image/svg+xml" href="{base}assets/mark.svg?v=20261225e"><link rel="stylesheet" href="{base}assets/studio-pro.css?v=20261225e"><script defer src="{base}assets/portfolio-i18n.js?v=20261225e"></script></head><body id="top">{header(base)}{content}{footer(base)}</body></html>"""
def media(p,base):
    art=p.get("artwork")
    if art:
        pictures=[f'<img src="{base}{e(path)}" alt="{e(alt)}" loading="lazy">' for path,alt in zip(art,p["artwork_alt"])]
        kind={"afterglow-cinema":"cinema-art","aerivel-studio":"commerce-art","kiyori-atelier":"kyoto-art"}.get(p["slug"],"restaurant-art")
        label={"cinema-art":"Licensed cinematic concept photography","commerce-art":"Licensed illustrative product photography","restaurant-art":"Original restaurant concept imagery","kyoto-art":"Original Kyoto atelier concept imagery"}[kind]
        return f'<div class="project-media flagship-art {kind}"><div class="art-main">{pictures[0]}</div><div class="art-pair">{pictures[1]}{pictures[2]}</div><span class="media-note">{e(label)}</span></div>'
    if p.get("screenshot"):
        return f'<div class="project-media image"><img src="{base}{e(p["screenshot"])}" alt="{e(p["screenshot_alt"])}" loading="lazy"><span class="media-note">{e(p["screenshot_kind"])}</span></div>'
    raise ValueError("Featured projects require verified project photography or media")
def chips(p):
    return f'<ul class="tech-list" aria-label="Technologies used">{"".join(f"<li>{e(x)}</li>" for x in p["stack"])}</ul>' if p["stack"] else ""
def badges(p):
    state="Live browser demo" if p.get("demo_url") and p.get("demo_label")=="Browser-local demo" else ("Static demo" if p.get("variant_url") and p.get("demo_url") else ("Read-only showcase" if p.get("showcase_url") else p["state"]))
    return f'<span class="category">{e(p["category"])}</span><span class="status {STATES[p["state"]]}">{e(state)}</span>'
def verified_links(p, base=""):
    a=[]
    if p.get("demo_url"):
        a.append(f'<a href="{link_url(p["demo_url"])}">{e(p.get("demo_label") or "Live demo")}</a>')
    if p.get("showcase_url"):
        a.append(f'<a href="{link_url(p["showcase_url"])}">Read-only showcase</a>')
    if p.get("local_demo") and not (p.get("demo_url") or p.get("showcase_url")):
        a.append(f'<a href="{base}{e(p["local_demo"])}">Local demo</a>')
    return "".join(a)
def card(p, featured=False):
    return f'<article class="project-card{" featured" if featured else ""}" data-project="{e(p["slug"])}">{media(p,"")}<div class="card-body"><div class="card-top">{badges(p)}</div><div><h3>{e(p["title"])}</h3><p>{e(p["summary"])}</p></div>{chips(p)}<div class="project-proof"><span>{e(p.get("proof_label") or "Verification")}</span><strong>{e(p["status_detail"])}</strong></div><div class="card-links">{verified_links(p)}<a href="projects/{e(p["slug"])}.html" aria-label="Read case study: {e(p["title"])}">Case study →</a></div></div></article>'
def contact_actions(profile):
    links=[]
    if profile.get("contact_url") and profile.get("contact_label"):
        links.append(f'<a class="button primary" href="{link_url(profile["contact_url"])}">{e(profile["contact_label"])}</a>')
    if profile.get("contact_email"):
        links.append(f'<a class="button secondary email-contact" href="mailto:{e(profile["contact_email"])}">{e(profile["contact_email"])}</a>')
    for field,label in (("github_profile","GitHub"),("linkedin_profile","LinkedIn")):
        if profile.get(field):
            links.append(f'<a class="button secondary" href="{link_url(profile[field])}">{label}</a>')
    if not links:
        links.append('<a class="button secondary" href="#work">Explore my work</a>')
    return "".join(links)
def home(profile,projects):
    return f'''<main id="main">
<section class="hero" aria-labelledby="hero-heading"><div class="container hero-grid"><div class="hero-content"><p class="overline"><span class="status-light"></span>INDEPENDENT SOFTWARE PORTFOLIO / JAPAN</p><h1 id="hero-heading">Affordable websites,<br><em>built for your business.</em></h1><p class="hero-lead">{e(profile["summary"])}</p><div class="button-row"><a class="button primary" href="#work">See live projects <span aria-hidden="true">↘</span></a><a class="button secondary" href="#contact">Get a project quote</a></div></div>
<aside class="hero-aside" aria-label="Application design approach"><div class="hero-art"><span class="hero-art-label">01 / INTERFACE</span><div class="hero-art-photo"><img src="assets/artwork/aerivel-hero.jpg" alt="Licensed interior photograph from the Aerivel storefront" width="640" height="400"></div><div class="hero-art-bottom"><span><b>02</b> / APPLICATION LOGIC</span><span><b>03</b> / DATA &amp; APIs</span></div></div></aside></div><div class="container hero-strip"><span>DESIGN WITH INTENT.</span><span>BUILD FOR FUNCTION.</span><span>VERIFY THE FLOW.</span></div></section>
<section id="work" class="section projects-section"><div class="container"><div class="section-heading"><div><p class="overline">01 / SELECTED PROJECTS</p><h2>Work that works.</h2></div><p>See the product in action, then explore the implementation and technical decisions behind it.</p></div><div class="featured-grid">{''.join(card(p,True) for p in projects)}</div><p class="project-note">Independent portfolio projects; sample data, not client work. Gallery visuals are credited project imagery, not screenshots.</p></div></section>
<section id="services" class="section services-section"><div class="container split"><div><p class="overline">02 / CAPABILITIES</p><h2>From idea to<br>working software.</h2><p class="muted">Development across the product, not just its surface.</p></div><div class="service-list"><article class="service"><span class="service-num">01</span><div><h3>Websites &amp; storefronts</h3><p>Responsive, visually considered browsing, product catalogs and meaningful customer interactions.</p></div></article><article class="service"><span class="service-num">02</span><div><h3>Full-stack applications</h3><p>REST APIs, account flows, database persistence, validation, and transactional business rules.</p></div></article><article class="service"><span class="service-num">03</span><div><h3>Internal workflow tools</h3><p>Dashboards and admin interfaces designed around real tasks, clean states and dependable data.</p></div></article><article class="service"><span class="service-num">04</span><div><h3>Multilingual business websites</h3><p>Localized customer journeys, language switching, Japan-time reservations and accessible layouts for international audiences.</p></div></article></div></div></section>
<section id="about" class="section"><div class="container"><div class="section-heading"><div><p class="overline">03 / ABOUT</p><h2>Hi, I’m Hemanth Nag.</h2></div></div><div class="about-grid"><article class="panel"><h3>Let’s make your business stand out.</h3><p>{e(profile["about"])}</p><p>{e(profile["approach"])}</p><a class="button primary" href="#contact">Discuss your project</a></article><article class="panel"><h3>What I can build for you</h3><ul class="skills"><li><strong>Affordable business sites</strong><span>Beautiful, mobile-friendly pages for shops, restaurants and services.</span></li><li><strong>Multilingual websites</strong><span>Reach local and international visitors in their own language.</span></li><li><strong>Stores &amp; reservations</strong><span>Product catalogs, bookings, ordering and simple management tools.</span></li><li><strong>Custom web applications</strong><span>Forms, dashboards and real backend workflows.</span></li></ul><p class="muted">Flexible scope. Clear quotation. No unnecessary extras.</p></article></div></div></section>
<section id="contact" class="section contact"><div class="container inquiry-layout"><div class="inquiry-intro"><p class="overline">04 / CONTACT</p><h2>Let’s build<br><em>something together.</em></h2><p>Tell me about your website, shop or web application. Share your requirements and I’ll reply by email.</p><div class="inquiry-points"><div><span>01</span><p>Start with a clear project brief.</p></div><div><span>02</span><p>Get a quote tailored to your budget.</p></div><div><span>03</span><p>Build a website that works for your business.</p></div></div><a class="inquiry-email" href="mailto:{e(profile["contact_email"])}">{e(profile["contact_email"])}</a><p class="contact-privacy">Your inquiry is kept private. Please don’t include passwords, payment information or confidential material.</p></div>
<form class="inquiry-card" id="project-inquiry" action="https://docs.google.com/forms/d/e/1FAIpQLSdnaOElOliqxv4gSkwsra0LtPcJrO1MA00DG3U0dwIzWzUjSw/formResponse" method="post"><div class="inquiry-top"><p class="overline">PROJECT INQUIRY</p><h3>Tell me what you need.</h3><p>Let’s find the right solution for your business.</p></div><div class="inquiry-fields"><label><span>Your name *</span><input name="entry.220009991" required autocomplete="name" maxlength="120" placeholder="Your name"></label><label><span>Your email *</span><input name="emailAddress" type="email" required autocomplete="email" maxlength="200" placeholder="name@example.com"></label></div><fieldset class="inquiry-options"><legend>What are you looking for?</legend><div class="service-pills"><button type="button" data-service="Business website" aria-pressed="false">Business website</button><button type="button" data-service="Multilingual site" aria-pressed="false">Multilingual site</button><button type="button" data-service="Online store" aria-pressed="false">Online store</button><button type="button" data-service="Web app" aria-pressed="false">Web app</button></div></fieldset><label><span>Project details *</span><textarea name="entry.484539842" required minlength="5" maxlength="3000" rows="5" placeholder="Tell me about your idea, goals or features."></textarea></label><label><span>Budget and timeline (optional)</span><input name="entry.1755279188" maxlength="180" placeholder="e.g. budget range, preferred launch date"></label><div class="inquiry-submit"><button class="button primary" type="submit">Send project inquiry <span aria-hidden="true">↗</span></button><small>Required fields are marked *. A confirmation page opens after sending.</small></div></form></div></section>
</main>'''
def detail(p,profile):
    links=[]
    if p.get("demo_url"):
        links.append(f'<a class="button primary" href="{link_url(p["demo_url"])}">{e(p.get("demo_label") or "Open live demo")}</a>')
    if p.get("showcase_url"):
        links.append(f'<a class="button secondary" href="{link_url(p["showcase_url"])}">Public read-only showcase</a>')
    if p.get("local_demo"):
        links.append(f'<a class="text-link" href="../{e(p["local_demo"])}">Bundled static demo</a>')
    run=f'<p class="local-run"><strong>Local setup:</strong> {e(p["local_setup"])}</p>' if p.get("local_setup") else ""
    variant=f'<article class="panel detail-wide"><p class="overline">Backend edition</p><h2>Full-stack implementation</h2><p>{e(p["variant_summary"])}</p><p>{e(p["variant_verification"])}</p><p><strong>Availability:</strong> {e(p["variant_scope"])}</p></article>' if p.get("variant_url") else ""
    date="<p>Public demo checked "+e(display_date(p["live_verified_at"]))+".</p>" if p.get("live_verified_at") else ("<p>Public showcase checked "+e(display_date(p["showcase_verified_at"]))+".</p>" if p.get("showcase_verified_at") else "")
    return f'''<main id="main" data-project="{e(p["slug"])}"><section class="detail-hero"><div class="container"><nav class="crumb" aria-label="Breadcrumb"><a href="../index.html#work">Projects</a> / <span aria-current="page">{e(p["title"])}</span></nav><div class="detail-grid"><div><div class="detail-top">{badges(p)}</div><h1>{e(p["title"])}</h1><p class="detail-summary">{e(p["summary"])}</p><p class="detail-status">{e(p["status_detail"])}</p>{chips(p)}{f'<div class="detail-links">{"".join(links)}</div>' if links else ''}{run}</div>{media(p,"../")}</div></div></section><section class="detail-main" aria-label="Case study details"><div class="container"><div class="detail-panels"><article class="panel"><p class="overline">01 / CONTEXT</p><h2>The problem</h2><p><strong>For:</strong> {e(p["audience"])}</p><p>{e(p["problem"])}</p></article><article class="panel"><p class="overline">02 / APPROACH</p><h2>Solution</h2><p>{e(p["solution"])}</p></article><article class="panel"><p class="overline">03 / FEATURES</p><h2>What it does</h2><ul>{"".join(f"<li>{e(f)}</li>" for f in p["features"])}</ul></article><article class="panel"><p class="overline">04 / ENGINEERING</p><h2>Technical detail</h2><p>{e(p["challenge"])}</p></article></div><article class="panel detail-wide"><p class="overline">05 / VERIFICATION</p><h2>Testing</h2><p>{e(p["verification"])}</p><div class="scope"><p><strong>Limits.</strong> {e(p["scope"])}</p>{date}</div></article><p class="project-note">Independent portfolio projects; sample data, not client work.</p><div class="detail-bottom"><a class="button secondary" href="../index.html#work">All project case studies</a></div></div></section></main>'''
def main():
    profile,projects=read_metadata()
    # dist contains generated output only; rebuild to avoid serving retired pages.
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST/"assets").mkdir(parents=True,exist_ok=True)
    (DIST/"projects").mkdir(parents=True,exist_ok=True)
    shutil.copytree(SRC/"static",DIST,dirs_exist_ok=True)
    (DIST/"index.html").write_text(document("Hemanth Nag | Engineer in Japan",profile["summary"],home(profile,projects)),encoding="utf-8")
    for p in projects:
        (DIST/"projects"/f'{p["slug"]}.html').write_text(document(p["title"]+" | Hemanth Nag",p["summary"],detail(p,profile),"../"),encoding="utf-8")
    print(f"Built index.html + {len(projects)} project pages")
if __name__=="__main__":
    main()
