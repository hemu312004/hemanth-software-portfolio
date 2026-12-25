import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import build
class Page(HTMLParser):
    def __init__(self,path):
        super().__init__();self.path=path;self.ids=set();self.hrefs=[];self.images=[];self.assets=[];self.tags=[];self.language=False;self.errors=[]
        self.feed(path.read_text())
    def handle_starttag(self,tag,attrs):
        self.tags.append(tag);d=dict(attrs)
        if "id" in d:
            if d["id"] in self.ids:self.errors.append("Duplicate id "+d["id"])
            self.ids.add(d["id"])
        if tag=="html":self.language=d.get("lang")=="en"
        if tag=="a":self.hrefs.append(d.get("href",""))
        if tag=="img":self.images.append(d)
        if d.get("src") and tag!="iframe":self.assets.append(d["src"])
        if tag=="iframe":self.errors.extend([] if d.get("src","").startswith("https://docs.google.com/forms/d/e/") else ["Unexpected iframe"])
        if tag=="link" and d.get("href"):self.assets.append(d["href"])
class PortfolioTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build.main();cls.files=[ROOT/"dist/index.html",*sorted((ROOT/"dist/projects").glob("*.html"))];cls.pages={p.resolve():Page(p) for p in cls.files}
    def test_distinct_pages(self):
        self.assertEqual(len(self.files),len(build.read_metadata()[1])+1)
        self.assertTrue((ROOT/"dist/index.html").exists())
        self.assertEqual({p.stem for p in self.files if p.parent.name=="projects"},{p["slug"] for p in build.read_metadata()[1]})
    def test_navigation_targets(self):
        for p in self.pages.values():
            for url in p.hrefs:
                parsed=urlparse(url)
                if parsed.scheme:
                    self.assertIn(parsed.scheme,{"https","mailto"});continue
                self.assertTrue(url)
                dest=(p.path.parent/parsed.path).resolve() if parsed.path else p.path.resolve()
                self.assertTrue(dest.exists(),f"{p.path}: missing {url}")
                if "/demos/" in str(dest):
                    self.assertEqual(dest.name,"index.html");continue
                self.assertIn(dest,self.pages,f"{p.path}: missing {url}")
                if parsed.fragment:self.assertIn(parsed.fragment,self.pages[dest].ids)
    def test_semantic_landmarks_and_assets(self):
        for p in self.pages.values():
            self.assertEqual(p.tags.count("h1"),1);self.assertEqual(p.tags.count("main"),1);self.assertTrue(p.language);self.assertIn("main",p.ids);self.assertEqual(p.errors,[]);self.assertEqual(p.tags.count("form"),1 if p.path.name=="index.html" else 0)
            for asset in p.assets:
                parsed=urlparse(asset);self.assertFalse(parsed.scheme or parsed.path.startswith("/"));self.assertTrue((p.path.parent/parsed.path).is_file())
            for image in p.images:
                self.assertIn("alt",image);self.assertTrue((p.path.parent/urlparse(image["src"]).path).resolve().exists())
        home=self.pages[(ROOT/"dist/index.html").resolve()]
        artwork=[i for i in home.images if "/artwork/" in i.get("src","")]
        self.assertEqual(len(artwork),1+3*len(build.read_metadata()[1]))
        self.assertTrue(all(i.get("alt") for i in artwork))
    def test_project_states_and_link_guard(self):
        profile,projects=build.read_metadata()
        expected={"afterglow-cinema":"afterglow-cinema","aerivel-studio":"aerivel-store"}
        self.assertEqual([x["slug"] for x in projects[:2]],list(expected))
        self.assertTrue(all(p["state"]=="Live" for p in projects[:2]))
        self.assertTrue(all(p["state"]!="In development" for p in projects))
        self.assertTrue(all("github.com/hemu312004" not in href for page in self.pages.values() for href in page.hrefs))
        self.assertTrue(all(p["repo_verified"] and p["repo_url"] for p in projects[:2]))
        home=self.pages[(ROOT/"dist/index.html").resolve()]
        for p in projects[:2]:
            slug=p["slug"];repo="https://github.com/hemu312004/"+expected[slug];detail=self.pages[(ROOT/"dist/projects"/(slug+".html")).resolve()]
            self.assertEqual(p["demo_url"],"https://hemu312004.github.io/"+expected[slug]+"/");self.assertTrue(p["demo_verified"]);self.assertTrue(p["live_verified_at"])
            self.assertIn(p["demo_url"],home.hrefs);self.assertIn(p["demo_url"],detail.hrefs)
            self.assertIn("Browser-local demo",detail.path.read_text())
            self.assertNotIn("Full-stack source",detail.path.read_text())
            self.assertEqual(p["repo_url"],repo);self.assertNotIn(repo,detail.hrefs);self.assertNotIn(repo,home.hrefs)
            self.assertNotIn("Open live demo",detail.path.read_text())
            self.assertIn("Local setup:",detail.path.read_text())
            self.assertIn("not publicly deployed",p["scope"].lower())
        if len(projects)==3:
            ember=projects[2]
            self.assertEqual(ember["slug"],"ember-table")
            self.assertIn("not publicly deployed",ember["scope"].lower())
            detail=self.pages[(ROOT/"dist/projects/ember-table.html").resolve()]
            if ember.get("demo_verified"):
                self.assertEqual(ember["demo_url"],"https://hemu312004.github.io/ember-table/")
                self.assertEqual(ember["state"],"Live")
                self.assertIn(ember["demo_url"],home.hrefs)
                self.assertIn(ember["demo_url"],detail.hrefs)
            else:
                self.assertFalse(ember.get("demo_url"))
                self.assertNotIn("https://hemu312004.github.io/ember-table/",home.hrefs)
            if ember.get("repo_verified"):
                self.assertEqual(ember["repo_url"],"https://github.com/hemu312004/ember-table")
                self.assertIn(ember["repo_url"],home.hrefs)
                self.assertIn(ember["repo_url"],detail.hrefs)
            else:
                self.assertFalse(ember.get("repo_url"))
        bad=dict(projects[0],state="Live",demo_url=None)
        with self.assertRaises(ValueError):build.validate(bad,profile)
        bad=dict(projects[0],repo_url="https://example.com",repo_verified=False)
        with self.assertRaises(ValueError):build.validate(bad,profile)
        bad=dict(projects[0],variant_url="https://example.com",variant_verified=False)
        with self.assertRaises(ValueError):build.validate(bad,profile)
    def test_kiyori_demo_and_source(self):
        _,projects=build.read_metadata()
        k=next(p for p in projects if p["slug"]=="kiyori-atelier")
        home=self.pages[(ROOT/"dist/index.html").resolve()]
        self.assertIn(k["demo_url"],home.hrefs);self.assertNotIn(k["repo_url"],home.hrefs)
        for p in (ROOT/"projects/kiyori-atelier/public").rglob("*"):
            if p.is_file():self.assertEqual(p.read_bytes(),(ROOT/"src/static/demos/kiyori-atelier"/p.relative_to(ROOT/"projects/kiyori-atelier/public")).read_bytes())
    def test_status_disclosures_no_placeholder_links(self):
        home=(ROOT/"dist/index.html").read_text();self.assertIn("Licensed cinematic concept photography",home);self.assertIn("Licensed illustrative product photography",home);self.assertNotIn("More applications",home);self.assertNotIn('href="#"',home);self.assertNotIn("Inventory Quality Desk",home);self.assertNotIn("SalesLab",home)
        for path in self.files:
            txt=path.read_text().lower();self.assertEqual(txt.count("independent portfolio projects; sample data, not client work"),1);self.assertNotIn("lorem ipsum",txt);self.assertNotIn("personal review and reproduction by hemanth remain pending",txt);self.assertNotRegex(txt,r"\b(?:confidential employer project|client testimonial placeholder|fake client review)\b")
    def test_retired_content_removed(self):
        retired=("quotestudio","workflowdesk","appointment-booking-api","reconcilelab","slotwise","quote-studio")
        for path in self.files:
            txt=path.read_text().lower()
            for name in retired:self.assertNotIn(name,txt)
        self.assertTrue((ROOT/"src/static/demos/kiyori-atelier/index.html").exists())
        self.assertTrue((ROOT/"dist/demos/kiyori-atelier/index.html").exists())
        self.assertEqual(len(list((ROOT/"dist/projects").glob("*.html"))),len(build.read_metadata()[1]))
        self.assertIn(len(build.read_metadata()[1]),(2,3,4))
    def test_public_contact_and_locales(self):
        html=(ROOT/"dist/index.html").read_text()
        self.assertIn("mailto:chhemanthnagnaidu@gmail.com",html)
        self.assertIn("https://docs.google.com/forms/d/e/",html);self.assertIn("formResponse",html);self.assertNotIn("<iframe",html)
        self.assertNotIn("KL University",html)
        self.assertNotIn("B.Tech",html)
        self.assertIn('id="portfolio-language"',html)
        self.assertEqual(html.count("<option value="),7)
        self.assertNotIn("docs.google.com/spreadsheets",html)
    def test_mobile_and_reduced_motion_css(self):
        css=(ROOT/"dist/assets/studio-pro.css").read_text();self.assertIn("@media(max-width:730px)",css);self.assertIn("prefers-reduced-motion",css);self.assertIn("focus-visible",css);self.assertIn("grid-template-columns:1fr",css)
if __name__=="__main__":unittest.main()
