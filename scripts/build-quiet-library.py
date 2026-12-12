#!/usr/bin/env python3
"""Turn the public Archive HTML into a self-contained Quiet document library.

Run with Python 3.8+. The original image paths remain canonical; Quiet's entry
point serves the lazy .assets/ requests from the site's existing images/.
Bundle format: https://github.com/s1dashu/quiet-md/blob/main/web/bundle.py
"""
from hashlib import sha1
from html import escape
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import struct
from unicodedata import normalize
from urllib.parse import quote
from uuid import UUID
import xml.etree.ElementTree as ET
import zlib


DIST = Path(__file__).resolve().parents[1] / "dist"
IMAGE_ROOT = DIST / "images"
WEB_ARCHIVE = "https://crucifixion-fxl.github.io/Archive/"
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


class DocumentParser(HTMLParser):
    """Parse the subset of HTML used by the static Archive without other packages."""
    def __init__(self):
        super().__init__()
        self.root = ET.Element("document")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = ET.SubElement(self.stack[-1], tag, {k: v or "" for k, v in attrs})
        if tag not in VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for index in reversed(range(1, len(self.stack))):
            if self.stack[index].tag == tag:
                del self.stack[index:]
                break

    def handle_data(self, data):
        parent = self.stack[-1]
        if len(parent):
            parent[-1].tail = (parent[-1].tail or "") + data
        else:
            parent.text = (parent.text or "") + data


def plain(node):
    return "".join(node.itertext()).strip()


def children(node):
    return escape(node.text or "") + "".join(render(child) + escape(child.tail or "") for child in node)


def image_src(image, attribute="src"):
    path = PurePosixPath(image.attrib[attribute])
    if path.parts[:1] != ("images",) or ".." in path.parts or not (DIST / path).is_file():
        raise ValueError("Missing public site image: " + str(path))
    return ".assets/" + str(path.relative_to("images"))


def figure_image(node, width=None):
    image = node.find("img")
    caption = node.find("figcaption")
    alt = image.get("alt", "")
    caption_text = plain(caption) if caption is not None else alt
    size = 'width="690"'
    if width is not None:
        size = f'width="{width}"'
        natural_width = int(image.get("width", 0))
        natural_height = int(image.get("height", 0))
        if natural_width > 0 and natural_height > 0:
            size += f' height="{round(width * natural_height / natural_width)}"'
    return f'<img src="{escape(image_src(image))}" {size} caption="{escape(caption_text)}" align="center"/>'


def render(node):
    """Quiet's rich document format has native headings, links, pictures and LaTeX."""
    tag = node.tag
    if tag == "img":
        return '<img src="{}" width="690" caption="{}" align="center"/>'.format(
            escape(image_src(node)), escape(node.get("alt", "")))
    if tag == "figure":
        return figure_image(node)
    if tag == "math":
        annotation = node.find(".//annotation[@encoding='application/x-tex']")
        if annotation is None:
            raise ValueError("MathML equation without its LaTeX source")
        return "<latex>" + escape(plain(annotation)) + "</latex>"
    if tag == "a":
        href = node.attrib["href"]
        if href.startswith("#"):
            href = WEB_ARCHIVE + href
        return f'<a href="{escape(href)}">{children(node)}</a>'
    if tag == "div" and node.get("class") == "project-links":
        return "".join("<p>" + render(a) + "</p>" for a in node.findall("a"))
    if tag == "div" and node.get("class") == "eq":
        return "<p>" + children(node) + "</p>"
    if tag == "details":
        return children(node)
    if tag == "summary":
        return "<p>" + children(node) + "</p>"
    if tag in ("strong", "em"):
        tag = {"strong": "b", "em": "i"}[tag]
    if tag in ("h4", "h5", "h6"):
        tag = "h" + str(int(tag[1]) - 3)
    if tag in ("p", "b", "i", "code", "h1", "h2", "h3", "ul", "ol", "li"):
        return f"<{tag}>{children(node)}</{tag}>"
    if tag == "br":
        return "<br/>"
    if tag in ("nav", "button", "script", "style"):
        return ""
    return children(node)


def build(html):
    parser = DocumentParser()
    parser.feed(html)
    tree = parser.root
    documents = {}
    routes = {name: "#" + name.lower() for name in ("About", "Writing", "Projects", "Photography", "Contact")}

    def add(folder, title, body, route):
        if any(c in title for c in ("/", "\\", "\0")) or not title.strip():
            raise ValueError("Unsupported title: " + title)
        path = folder + "/" + title + ".xml"
        if path in documents:
            raise ValueError("Duplicate document: " + path)
        contents = "<title>" + escape(title) + "</title>\n" + body.strip() + "\n"
        ET.fromstring("<document>" + contents + "</document>")
        documents[path] = contents.encode()
        routes[path] = route

    def panel(name):
        node = tree.find(f".//section[@id='panel-{name}']")
        if node is None:
            raise ValueError("Missing section: " + name)
        return node

    display_name = plain(tree.find(".//h1"))
    add("About", display_name, "".join(map(render, panel("about").findall("p"))), "#about")

    topics = {item.get("data-entry-id"): item.get("data-folder")
              for item in tree.findall(".//ul[@id='writing-list']/li")}
    for article in panel("writing").iter("article"):
        title = article.find("h3")
        slug = article.attrib["id"][len("writing-detail-"):]
        topic = topics[slug].replace("-", " ").capitalize()
        folder = "Writing/" + topic
        routes[folder] = "#writing?folder=" + quote(topics[slug])
        body = "\n".join(render(child) for child in article if child is not title)
        add(folder, plain(title), body, "#writing?item=" + quote(slug))

    projects = panel("projects")
    index = [render(projects.find(".//p[@class='projects-intro']"))]
    project_list = projects.find(".//ul[@id='projects-list']")
    page_size = max(1, int(project_list.get("data-page-size", "5")))
    items = project_list.findall("li")
    for position, item in enumerate(items):
        article = item.find("article")
        title_link = article.find(".//h3/a")
        summary = render(article.find(".//p[@class='project-summary']"))
        stack = article.find(".//p[@class='project-meta']")
        description = summary + "\n<p><i>" + escape(plain(stack)) + "</i></p>"
        links = article.find(".//div[@class='project-links']")
        extra_links = render(links) if links is not None else ""
        if position < page_size:
            index.append("<h1>" + render(title_link) + "</h1>\n" + description + extra_links)
        source = escape(title_link.attrib["href"])
        body = description + f'\n<p><a href="{source}">View repository on GitHub</a></p>' + extra_links
        preview = article.find(".//figure[@class='project-preview']")
        if preview is not None:
            body += "\n" + figure_image(preview, width=900)
        add("Projects", plain(title_link), body, "#projects?item=" + quote(item.attrib["data-entry-id"]))
    if len(items) > page_size:
        index.append(f'<p><a href="{WEB_ARCHIVE}#projects?page=2">More projects</a></p>')
    index.append("<p>" + render(projects.find(".//a[@class='projects-profile']")) + "</p>")
    # Quiet opens a folder's namesake document when the visitor selects that folder.
    add("Projects", "Projects", "\n".join(index), "#projects")

    previews = set()
    photos = panel("photography").find(".//ul[@id='photography-list']")
    for item in photos.findall("li"):
        slug = item.attrib["data-entry-id"]
        figure = item.find(".//figure[@data-photo-detail]")
        if figure is None or figure.get("data-photo-detail") != slug:
            raise ValueError(f"Missing photograph for {slug}")
        caption = figure.find("figcaption")
        title = caption.find("strong")
        photo = figure.find("img")
        # Quiet uses a note's first image for its folder card as well as the note itself.
        preview = image_src(figure, "data-thumbnail") if figure.get("data-thumbnail") else image_src(photo)
        previews.add(preview)
        original = WEB_ARCHIVE + quote(photo.attrib["src"])
        metadata = " · ".join(render(part) for part in caption if part is not title)
        body = f'<img src="{escape(preview)}" width="690" align="center"/>'
        if metadata:
            body += f"\n<p>{metadata}</p>"
        body += f'\n<p><a href="{escape(original)}">Open original</a></p>'
        add("Photography", plain(title), body, "#photography?item=" + quote(slug))

    contact = panel("contact")
    body = render(contact.find("p"))
    for group in contact.findall(".//dl/div"):
        body += f"<h2>{escape(plain(group.find('dt')))}</h2>{render_as_paragraph(group.find('dd'))}"
    add("Contact", "Contact", body, "#contact")

    pictures = sorted(previews | {image_src(image) for image in tree.findall(".//main//img")})
    entries = dict(documents)
    # Quiet merges these initial widths with the visitor's newer per-document settings.
    widths = {}
    for path in documents:
        if path.startswith("Projects/"):
            # Use Quiet's path-derived document ID (core/src/meta.rs, path_id).
            digest = sha1(normalize("NFC", path).encode()).digest()
            doc_id = str(UUID(bytes=digest[:16], version=5))
            widths[doc_id] = {"path": [path, 1], "width": ["wide", 1]}
    entries[".quiet/meta/archive.json"] = json.dumps({
        "v": 1, "device": {"id": "archive"}, "items": widths
    }).encode()
    entries[".web/routes.json"] = json.dumps(routes, ensure_ascii=False).encode()
    entries[".web/lazy"] = "\n".join(pictures).encode()
    entries[".quiet/format.json"] = b'{"format":6}'
    entries[".quiet/preferences.json"] = json.dumps({
        "language": "en", "english": True, "theme": "feishu", "feishu": True, "auto_update": False,
        "appearance": "light", "quick_hotkey": False
    }).encode()
    return entries


def render_as_paragraph(node):
    return "<p>" + children(node) + "</p>"


def pack(entries):
    # QMZ1 decompresses to length-prefixed UTF-8 paths followed by file bytes.
    output = BytesIO()
    for name, data in sorted(entries.items()):
        for value in (name.encode(), data):
            output.write(struct.pack("<I", len(value)))
            output.write(value)
    return b"QMZ1" + zlib.compress(output.getvalue(), 9)


if __name__ == "__main__":
    source = DIST / "archive.html"
    entries = build(source.read_text(encoding="utf-8"))
    output = DIST / "quiet/libraries/archive.qmdb"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(pack(entries))
    print(f"Built {sum(p.endswith('.xml') for p in entries)} notes, "
          f"{len(entries['.web/lazy'].splitlines())} lazy images, {output.stat().st_size:,} bytes")
