"""Build a portable static site. All paths are relative to this independent folder."""
from argparse import ArgumentParser
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
from functools import lru_cache
from hashlib import sha256
from html import unescape
import io
import json
import math
from pathlib import Path
import re
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

from jinja2 import Environment, FileSystemLoader, StrictUndefined, pass_context
import markdown
from markupsafe import Markup, escape
import qrcode
from qrcode.image.svg import SvgPathImage
import yaml

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parent
CONTENT = SOURCE / "content"
DATA = SOURCE / "data"
TEMPLATES = SOURCE / "templates"
env = Environment(
    loader=FileSystemLoader(TEMPLATES),
    autoescape=True,
    trim_blocks=True,
    lstrip_blocks=True,
    undefined=StrictUndefined,
    keep_trailing_newline=True,
)


def read_data(name):
    return yaml.safe_load((DATA / (name + ".yml")).read_text(encoding="utf-8"))


def visitor_dots(cells):
    """Render the same Natural Earth I dots as visitors.js, including without JS."""
    dots = []
    for cell in cells:
        lon, lat, visits = cell["lon"], cell["lat"], cell["visits"]
        if not (all(type(value) is int for value in (lon, lat, visits)) and
                abs(lon) <= 180 and abs(lat) <= 90 and 0 < visits < 2**53):
            raise ValueError("Invalid visitor grid cell")
        longitude, p = math.radians(lon), math.radians(lat)
        p2, p4 = p * p, p ** 4
        x = 540 + 191 * longitude * (.8707 - .131979 * p2 + p4 * (-.013791 + p4 * (.003971 * p2 - .001529 * p4)))
        y = 280 - 191 * p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4)))
        n = visits if visits <= 10 else min(85, round(10 + 7 * math.log(visits / 10)))
        for i in range(n):
            a, r = i * 2.399963 + lon * .17 + lat * .41, math.sqrt(i) * 4.7
            dots.append(f"M{x + r * math.cos(a):.2f},{y + r * math.sin(a):.2f}h.01")
    return "".join(dots)


def visitor_snapshot(endpoint, refresh):
    # Only an explicit refresh contacts the public, read-only endpoint.
    path = DATA / "visitors.json"
    if refresh:
        if urlsplit(endpoint).scheme != "https":
            raise ValueError("Configure an HTTPS visitors_api before refreshing")
        request = Request(endpoint, headers={"User-Agent": "YujieHomepageMap/1.0", "Accept": "application/json"})
        with urlopen(request, timeout=12) as response:
            stamp = parsedate_to_datetime(response.headers["Date"]).astimezone(timezone.utc)
            rows = json.load(response)["cells"]
        if not isinstance(rows, list):
            raise ValueError("Invalid visitor distribution")
        data = {"endpoint": endpoint, "at": stamp.isoformat(),
                "cells": [{key: row[key] for key in ("lon", "lat", "visits")} for row in rows]}
    elif endpoint and path.exists():
        data = json.loads(path.read_text(encoding="utf-8"))
        if data["endpoint"] != endpoint:
            return None
        stamp = datetime.fromisoformat(data["at"])
    else:
        return None
    dots = visitor_dots(data["cells"])
    total = sum(row["visits"] for row in data["cells"])
    if total >= 2**53:
        raise ValueError("Visitor total exceeds the browser's safe integer range")
    if refresh:
        path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return dict(dots=dots, total=total, at=data["at"], date=stamp.date().isoformat(),
                timestamp=stamp.strftime("%Y-%m-%d %H:%M UTC"))


def write(path, value):
    target = ROOT / path
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(value, encoding="utf-8")


def text_only(source):
    return unescape(re.sub(r"<[^>]+>", "", source)).strip()


def render_md(source):
    return Markup(markdown.markdown(source, extensions=["sane_lists"]))


def filename(url):
    """Make normal site paths navigable from a downloaded directory, too."""
    path = url.split("#", 1)[0].lstrip("/")
    if not path or path.endswith("/") or not Path(path).suffix:
        return path.rstrip("/") + "/index.html" if path else "index.html"
    return path


@lru_cache
def asset_version(path):
    return sha256((ROOT / path.lstrip("/")).read_bytes()).hexdigest()[:12]


@pass_context
def link(ctx, route):
    if not route.startswith("/") or route.startswith("//"):
        return route
    url = urlsplit(route)
    href = ctx["prefix"] + filename(url.path)
    if url.query:
        href += "?" + url.query
    elif url.path.startswith(("/assets/css/", "/assets/js/")) and url.path.endswith((".css", ".js")):
        # Keep cached styles and scripts in sync with the markup that uses them.
        href += "?v=" + asset_version(url.path)
    if url.fragment:
        if url.path == ctx["route"]:
            return "#" + url.fragment
        href += "#" + url.fragment
    return href


@lru_cache
def icon(name):
    # The original icon sets ship in _src/icons with their respective licenses.
    source = (SOURCE / "icons" / (name + ".svg")).read_text()
    svg = re.search(r"<svg[^>]*>(.+?)</svg>", source, re.S)[1]
    svg = re.sub(r"<title>.*?</title>", "", svg).strip()
    attrs = ('fill="currentColor"' if name.startswith("brand-") else
             'fill="none" stroke="currentColor" stroke-width="1.75" '
             'stroke-linecap="round" stroke-linejoin="round"')
    return Markup(f'<svg aria-hidden="true" focusable="false" class="icon icon-{name}" '
                  f'viewBox="0 0 24 24" width="20" height="20" {attrs}>{svg}</svg>')


def bi(en, zh):
    return (Markup('<span class="en" lang="en">{}</span><span class="zh" lang="zh-CN">{}</span>')
            .format(en, zh))


def month(value, lang):
    if not value:
        return "至今" if lang == "zh" else "present"
    when = datetime.strptime(str(value), "%Y-%m")
    return f"{when.year}.{when.month}" if lang == "zh" else when.strftime("%b %Y")


def load_papers():
    papers = []
    for path in sorted((CONTENT / "papers").glob("*.md"), reverse=True):
        _, front_matter, body = path.read_text().split("---", 2)
        paper = yaml.safe_load(front_matter)
        paper["body"] = render_md(body)
        paper["plain_citation"] = text_only(paper["citation"])
        paper["arxiv"] = paper["paperurl"].rsplit("/", 1)[-1]
        paper["key"] = path.stem[11:]
        if not (ROOT / "images" / paper["figure"]).is_file():
            raise FileNotFoundError(paper["figure"])
        papers.append(paper)
    return papers


def prepare_history(history):
    for group in ("education", "experience"):
        for event in history[group]:
            for lang in ("en", "zh"):
                event[lang] = " & ".join(org[lang] for org in event["institutions"])
                event["dates_" + lang] = (month(event["start"], lang)
                                          + " – " + month(event.get("end"), lang))
    return history


def prepare_news(items):
    for item in items:
        item["date"] = str(item["date"])
        period = datetime.strptime(item["date"][:7], "%Y-%m")
        item["date_en"] = period.strftime("%b %Y")
        item["date_zh"] = period.strftime("%Y.%m")
    return sorted(items, key=lambda item: item["date"], reverse=True)


def read_bio(lang):
    return render_md((CONTENT / f"about.{lang}.md").read_text())


def contact_files(profile):
    email = profile["email"]
    card = "\r\n".join([
        "BEGIN:VCARD", "VERSION:3.0", "N:Tu;Yujie;;;",
        f"FN:{profile['name']}", f"ORG:{profile['employer']}",
        f"EMAIL;TYPE=INTERNET:{email}", f"URL:{profile['url']}/", "END:VCARD", ""
    ])
    (ROOT / "files/yujie-tu.vcf").write_bytes(card.encode())
    qr = qrcode.make(card, image_factory=SvgPathImage, border=4, box_size=6)
    result = io.BytesIO()
    qr.save(result)
    write("images/contact.svg", result.getvalue().decode())


def write_index():
    rows = []

    def add(title, zh, url, kind, words=""):
        rows.append({"en": title, "zh": zh, "url": url, "kind": kind, "words": words})

    for n in navigation:
        add(n["title"], n["title_zh"], n["url"], "page")
    for fact in facts:
        add(fact["title"], fact["title_zh"], "/funfacts/#" + fact["id"], "section",
            fact["en"] + " " + fact["zh"])
    for s in sections:
        key = s["id"]
        words = ""
        if key in history:
            words = " ".join(
                " ".join(filter(None, (entry["en"], entry.get("role_en"), entry.get("detail_en"))))
                + " " + entry["zh"] + entry.get("role_zh", "") + entry.get("detail_zh", "")
                for entry in history[key]
            )
        elif key == "about":
            words = "Yujie Tu 涂宇杰 " + profile["email"] + " " + " ".join(
                text_only(str(bio)) for bio in bios.values())
        add(s["en"], s["zh"], "/#" + key, "section", words)
    for p in papers:
        group = topics[p["category"]]
        add(p["title"], p["title"], p["permalink"], "paper",
            p["plain_citation"] + " " + group["title_zh"] + " " + text_only(p["excerpt"]))
    for p in projects:
        add(p["repo"], p["repo"], "/projects/#" + p["id"], "project",
            unescape(p["desc_en"]) + " " + p["desc_zh"])
    for key, group in topics.items():
        add(group["title"], group["title_zh"], "/publications/#group-" + key, "topic")
    add("Sitemap", "站点地图", "/sitemap/", "page")
    index = json.dumps(rows, ensure_ascii=False, indent=2)
    write("assets/js/search-index.js", "window.siteIndex = " + index + ";\n")


def save_page(route, template, title, zh, section="", **data):
    path = filename(route)
    prefix = "../" * (len(Path(path).parts) - 1)
    html = env.get_template(template + ".html").render(
        prefix=prefix, route=route, title=title, title_zh=zh, current=section,
        template=template, **data
    )
    write(path, html)
    rendered.append(route)


def redirect(route, destination):
    path = filename(route)
    prefix = "../" * (len(Path(path).parts) - 1)
    write(path, env.get_template("redirect.html").render(target=prefix + filename(destination)))


def make_sitemap():
    root = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    paths = [r for r in rendered if r != "/404.html"]
    paths += ["/files/" + f.name for f in sorted((ROOT / "files").glob("*.pdf"))]
    paths.append("/talkmap/map.html")
    for path in paths:
        url = ET.SubElement(root, "url")
        ET.SubElement(url, "loc").text = profile["url"].lower() + path
        if path.startswith("/publication/"):
            ET.SubElement(url, "lastmod").text = path.split("/")[-1][:10]
    ET.indent(root, space="  ")
    (ROOT / "sitemap.xml").write_bytes(ET.tostring(root, encoding="utf-8", xml_declaration=True))


parser = ArgumentParser(description=__doc__)
parser.add_argument("--refresh-visitors", action="store_true", help="Fetch an updated visitor map for offline display")
args = parser.parse_args()
profile = read_data("profile")
snapshot = visitor_snapshot(profile.get("visitors_api", ""), args.refresh_visitors)
topics = read_data("categories")
navigation = read_data("navigation")
sections = read_data("sections")
history = prepare_history(read_data("history"))
facts = read_data("funfacts")
papers = load_papers()
projects = read_data("projects")
news = prepare_news(read_data("news"))
directory = read_data("directory")
bios = {lang: read_bio(lang) for lang in ("en", "zh")}
rendered = []
for project in projects:
    project["id"] = project["repo"].split("/")[1].lower().replace(".", "-")
    project["desc_en"] = unescape(project["desc_en"])
    project["desc_zh"] = unescape(project["desc_zh"])
    project["models"] = project.get("hf_models", [])
    project["datasets"] = project.get("hf_datasets", [])

env.globals.update(
    bi=bi, icon=icon, link=link, profile=profile, topics=topics, papers=papers,
    nav=navigation, sections=sections, history=history, projects=projects, news=news,
    bios=bios, directory=directory, today=date.today(), encode=lambda x: quote(x, safe=""),
    nav_icons=["house", "book-open", "folder-git-2", "sparkles"],
)
env.filters["plain"] = text_only
contact_files(profile)
write_index()
featured = sorted((p for p in papers if "featured_order" in p), key=lambda p: p["featured_order"])
save_page("/", "home", profile["name"], profile["name_zh"], "/", featured=featured, snapshot=snapshot)
save_page("/publications/", "publications", "Publications", "论文", "/publications/")
save_page("/projects/", "projects", "Projects", "项目", "/projects/",
          stats=read_data("project_stats"),
          n_first=sum(p["role"] == "first" for p in projects),
          n_models=sum(len(p["models"]) + len(p["datasets"]) for p in projects))
save_page("/funfacts/", "fun", "Fun Facts", "Fun Facts", "/funfacts/", facts=facts)

for i, paper in enumerate(papers):
    save_page(paper["permalink"], "paper", paper["title"], paper["title"], "/publications/",
              paper=paper, previous=papers[i + 1] if i + 1 < len(papers) else None,
              following=papers[i - 1] if i else None)
    redirect(paper["permalink"] + ".html", paper["permalink"])

for slug in ("sitemap", "collection-archive", "page-archive", "archive-layout-with-content",
             "portfolio", "categories", "year-archive", "tags", "terms", "non-menu-page", "404"):
    route = "/404.html" if slug == "404" else f"/{slug}/"
    source = CONTENT / "pages" / (slug + ".html")
    fragment = Markup(source.read_text()) if source.exists() else ""
    heading = directory[route]
    zh = {"sitemap": "站点地图", "terms": "条款与隐私政策", "404": "找不到页面"}.get(slug, heading)
    save_page(route, "extra", heading, zh, slug=slug, fragment=fragment)

for alias, target in json.loads((ROOT / "redirects.json").read_text()).items():
    redirect(alias, urlsplit(target).path)
make_sitemap()
print(f"Built {len(rendered)} pages, {len(papers)} papers, {len(projects)} projects and {len(news)} updates.")
