"""Publish the small public guide catalogue after standalone copies are built."""
import json
from html import escape
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

WEB = Path(__file__).resolve().parents[2] / "web"
BASE = "https://" + (WEB / "CNAME").read_text().strip() + "/"
NAME = "Empyreum — Bible Visualiser"
ABOUT = "Explore an interactive Bible map, follow cross-references and read Scripture alongside the Church Fathers. Free to use, with no account required."


def metadata(path, title, description):
    title, description = escape(title), escape(description)
    return f'''<link rel="canonical" href="{BASE}{path}">
<meta name="description" content="{description}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Empyreum">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{BASE}{path}">
<meta property="og:image" content="{BASE}explore/sky.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Empyreum Bible Visualiser · a golden star in a sky of concentric orbits">
<meta name="twitter:card" content="summary_large_image">'''


def publish(dist, html, connections):
    guides = json.loads((WEB / "src/discovery.v1.json").read_text())
    root = dist / "explore"
    root.mkdir()
    for name in ("guide.css", "sky.png"):
        (root / name).write_bytes((WEB / "discovery" / name).read_bytes())
    urls = [BASE]
    for item in guides:
        route = urlsplit(item["route"])
        key = parse_qs(route.query).get("id", [None])[0]
        if route.scheme or route.netloc or route.path not in ("", "offline/john-prologue.html"):
            raise ValueError("Unexpected guide route")
        if key and key not in connections:
            raise ValueError(f"Unpublished connection {key}")
        folder = root / item["slug"]
        folder.mkdir()
        path = f'explore/{folder.name}/'
        urls.append(BASE + path)
        title = item["title"] + " · Empyreum"
        steps = "".join(f"<li>{escape(step)}</li>" for step in item["steps"])
        others = "".join(f'<a href="../{g["slug"]}/">{escape(g["title"])}</a>' for g in guides if g != item)
        page = f'''<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title>{metadata(path, title, item["intro"])}
<link rel="stylesheet" href="../guide.css"></head>
<body><header><a href="../../">✦ Empyreum</a><span>Bible Visualiser</span></header>
<main><article><small>Guided reading · {guides.index(item)+1:02d} / {len(guides):02d}</small>
<h1>{escape(item["title"])}</h1><p>{escape(item["intro"])}</p>
<a class="open" href="../../{escape(item["route"])}">Open in Empyreum →</a>
<h2>{escape(item["question"])}</h2><ol>{steps}</ol>
<aside>{escape(item["source"])}</aside></article>
<nav aria-label="Other guided readings"><h2>Explore further</h2>{others}</nav></main>
<footer><a href="../../">Return to the star map</a> · Free to use · No account needed</footer></body></html>'''
        (folder / "index.html").write_text(page, encoding="utf-8")
    (dist / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
    locations = "".join(f"<url><loc>{url}</loc></url>\n" for url in urls)
    (dist / "sitemap.xml").write_text(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + locations + '</urlset>\n')
    marker = '<meta name="robots" content="noindex">'
    if html.count(marker) != 1:
        raise ValueError("Missing preview guard")
    links = "".join(f'<li><a href="./explore/{g["slug"]}/">{escape(g["title"])}</a></li>' for g in guides)
    intro = f'<noscript><article><h1>{NAME}</h1><p>{ABOUT}</p><ul>{links}</ul></article></noscript>'
    return html.replace(marker, metadata("", NAME, ABOUT)).replace("<body>", "<body>" + intro)
