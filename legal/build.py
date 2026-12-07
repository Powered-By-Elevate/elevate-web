"""Build /privacy and /terms from legal/*.md in the site's own shell (taken from portal.html).

    python3 legal/build.py

The words live in legal/privacy.md and legal/terms.md. Edit those, run this, publish.
"""
import html, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = {"privacy": ("Privacy Policy", "How Elevate Managed Services collects, uses and protects information in the Client Portal."),
         "terms": ("Terms of Use", "The terms for using the Elevate Managed Services Client Portal.")}
STYLE = """<style>
.legal{max-width:760px;margin:0 auto;font-size:17px;line-height:1.65;color:#2e2e2e}
.legal h2{font-size:24px;margin:44px 0 12px;line-height:1.25}
.legal p{margin:0 0 16px}.legal ul{margin:0 0 18px;padding-left:22px}.legal li{margin:0 0 8px}
.legal table{width:100%;border-collapse:collapse;margin:8px 0 22px;font-size:16px}
.legal th,.legal td{text-align:left;padding:10px 12px;border-bottom:1px solid #e3ddd1;vertical-align:top}
.legal th{font-weight:600}.legal .upd{color:#6b6b6b;font-size:15px}
.legal a{color:#0c6980}
</style>"""


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\b(hello@elevatemanagedservices\.com)\b", r'<a href="mailto:\1">\1</a>', t)
    t = re.sub(r"(?<![\w/@.])((?:portal\.)?elevatemanagedservices\.com(?:/[a-z]+)?)", r'<a href="https://\1">\1</a>', t)
    return t


def body(md):
    out, lines, i = [], md.strip().split("\n"), 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1
        elif ln.startswith("# "):
            i += 1                                   # the page's own h1 is in the hero
        elif ln.startswith("## "):
            out.append(f"<h2>{inline(ln[3:])}</h2>"); i += 1
        elif ln.startswith("- "):
            items = []
            while i < len(lines) and lines[i].startswith("- "):
                items.append(f"<li>{inline(lines[i][2:])}</li>"); i += 1
            out.append("<ul>" + "".join(items) + "</ul>")
        elif ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip("|").split("|")]); i += 1
            head, rest = rows[0], rows[2:]
            out.append("<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"
                       + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rest) + "</tbody></table>")
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not lines[i].startswith(("#", "- ", "|")):
                para.append(lines[i]); i += 1
            text = " ".join(para)
            cls = ' class="upd"' if "Last updated" in text else ""
            out.append(f"<p{cls}>{inline(text)}</p>")
    return "\n".join(out)


def main():
    shell = (ROOT / "portal.html").read_text()
    a = shell.index('<header class="hero')
    z = shell.rindex("<footer")
    for slug, (title, desc) in PAGES.items():
        md = (ROOT / "legal" / f"{slug}.md").read_text()
        hero = (f'<header class="hero hero--page hero--short"><div class="hero__wash"></div><div class="shell hero__top"><div>'
                f'<span class="eyebrow rv-in">Client portal</span><h1 class="display rv-in" style="margin-top:22px">{title}</h1></div></div></header>')
        page = shell[:a] + hero + f'<section class="sec" style="padding-top:0"><div class="shell"><div class="legal">{body(md)}</div></div></section>' + shell[z:]
        page = re.sub(r"<title>[^<]*</title>", f"<title>{title} | Elevate Managed Services</title>", page, count=1)
        page = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + desc + m.group(2), page, count=1)
        page = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m: m.group(1) + title + m.group(2), page)
        page = re.sub(r'(<meta property="og:description" content=")[^"]*(")', lambda m: m.group(1) + desc + m.group(2), page)
        page = re.sub(r'(<link rel="canonical" href=")[^"]*(")', lambda m: m.group(1) + f"https://elevatemanagedservices.com/{slug}" + m.group(2), page)
        page = re.sub(r'(<meta property="og:url" content=")[^"]*(")', lambda m: m.group(1) + f"https://elevatemanagedservices.com/{slug}" + m.group(2), page)
        page = page.replace(' aria-current="page"', "")
        page = page.replace("</head>", STYLE + "</head>", 1)
        (ROOT / f"{slug}.html").write_text(page)
        print(slug, len(page))


if __name__ == "__main__":
    main()
