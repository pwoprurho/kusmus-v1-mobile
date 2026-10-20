"""
KUSMUS Sovereign Website Cloner & Information Extractor
Allows local offline mirroring of websites and structured content extraction.
"""
import os
import re
import sys
import json
import hashlib
from urllib.parse import urljoin, urlparse

try:
    import requests
except ImportError:
    requests = None

try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None


def get_default_mirror_dir(domain):
    android_media = "/storage/emulated/0/Android/data/org.kusmus/files/media/mirrors"
    if os.path.exists("/storage/emulated/0/Android"):
        base_dir = android_media
    else:
        base_dir = os.path.join(os.path.expanduser("~"), "kusmus_mirrors")
    clean_domain = re.sub(r'[^\w\-_\.]', '_', domain)
    return os.path.join(base_dir, clean_domain)


def clone_website(url, max_pages=3, download_assets=True, output_dir=None):
    """
    Clones and mirrors a website (HTML, CSS, JS, images) locally for offline browsing.
    """
    if not requests:
        return {"success": False, "error": "The 'requests' module is not installed."}
    if not BeautifulSoup:
        return {"success": False, "error": "The 'BeautifulSoup' (bs4) module is not installed."}

    parsed_target = urlparse(url)
    if not parsed_target.scheme:
        url = "https://" + url
        parsed_target = urlparse(url)

    domain = parsed_target.netloc or "mirrored_site"
    if not output_dir:
        output_dir = get_default_mirror_dir(domain)

    assets_dir = os.path.join(output_dir, "assets")
    os.makedirs(assets_dir, exist_ok=True)

    headers = {
        "User-Agent": "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8"
    }

    session = requests.Session()
    session.headers.update(headers)

    visited_pages = set()
    to_visit = [url]
    page_files = {}
    saved_assets = {}
    total_assets = 0

    def sanitize_filename(name, default_ext=".dat"):
        clean = re.sub(r'[^\w\-_\.]', '_', name)
        if len(clean) > 60:
            clean = clean[:50]
        if "." not in clean:
            clean += default_ext
        return clean

    def download_asset(asset_url, page_url):
        nonlocal total_assets
        if not asset_url or asset_url.startswith("data:") or asset_url.startswith("javascript:"):
            return asset_url
        full_asset_url = urljoin(page_url, asset_url)
        if full_asset_url in saved_assets:
            return saved_assets[full_asset_url]

        try:
            parsed_a = urlparse(full_asset_url)
            orig_name = os.path.basename(parsed_a.path)
            ext = os.path.splitext(orig_name)[1]
            if not ext:
                ext = ".asset"
            url_hash = hashlib.md5(full_asset_url.encode("utf-8")).hexdigest()[:8]
            fname = f"{url_hash}_{sanitize_filename(orig_name, ext)}"
            dest_path = os.path.join(assets_dir, fname)

            r = session.get(full_asset_url, timeout=12, stream=True)
            if r.status_code == 200:
                with open(dest_path, "wb") as f:
                    for chunk in r.iter_content(chunk_size=16384):
                        f.write(chunk)
                total_assets += 1
                rel_path = f"assets/{fname}"
                saved_assets[full_asset_url] = rel_path
                return rel_path
        except Exception:
            pass
        return asset_url

    # Assign filenames first
    page_queue = []
    while to_visit and len(page_queue) < max_pages:
        curr_url = to_visit.pop(0)
        curr_url_clean = curr_url.split("#")[0].rstrip("/")
        if curr_url_clean in visited_pages:
            continue
        visited_pages.add(curr_url_clean)

        fname = "index.html" if len(page_queue) == 0 else f"page_{len(page_queue)}.html"
        page_files[curr_url_clean] = fname
        page_queue.append((curr_url, fname))

        if len(page_queue) < max_pages:
            try:
                probe_res = session.get(curr_url, timeout=10)
                if probe_res.status_code == 200:
                    probe_soup = BeautifulSoup(probe_res.text, "html.parser")
                    for a in probe_soup.find_all("a", href=True):
                        href = a["href"].strip()
                        abs_link = urljoin(curr_url, href).split("#")[0].rstrip("/")
                        p_link = urlparse(abs_link)
                        if p_link.netloc == parsed_target.netloc and abs_link not in visited_pages:
                            if not any(abs_link.lower().endswith(e) for e in [".pdf", ".zip", ".exe", ".png", ".jpg", ".mp4"]):
                                if abs_link not in to_visit:
                                    to_visit.append(abs_link)
            except Exception:
                pass

    cloned_pages = []
    for page_url, file_name in page_queue:
        try:
            res = session.get(page_url, timeout=12)
            if res.status_code != 200:
                continue

            soup = BeautifulSoup(res.text, "html.parser")

            if download_assets:
                for link in soup.find_all("link", href=True):
                    rel = link.get("rel", [])
                    if isinstance(rel, list):
                        rel = " ".join(rel)
                    if "stylesheet" in rel.lower() or "icon" in rel.lower():
                        link["href"] = download_asset(link["href"], page_url)

                for script in soup.find_all("script", src=True):
                    script["src"] = download_asset(script["src"], page_url)

                for img in soup.find_all("img", src=True):
                    img["src"] = download_asset(img["src"], page_url)
                    if img.get("srcset"):
                        del img["srcset"]

            for a in soup.find_all("a", href=True):
                full_href = urljoin(page_url, a["href"]).split("#")[0].rstrip("/")
                if full_href in page_files:
                    a["href"] = page_files[full_href]

            out_path = os.path.join(output_dir, file_name)
            with open(out_path, "w", encoding="utf-8") as f:
                f.write(str(soup))
            cloned_pages.append({"url": page_url, "file": file_name, "path": out_path})
        except Exception:
            continue

    index_path = os.path.join(output_dir, "index.html")
    if os.path.exists(index_path):
        return {
            "success": True,
            "domain": domain,
            "mirror_directory": output_dir,
            "index_path": index_path,
            "pages_cloned": len(cloned_pages),
            "assets_downloaded": total_assets,
            "summary": f"Successfully mirrored {domain} to {output_dir}. Cloned {len(cloned_pages)} page(s) and {total_assets} asset(s). Open index.html for offline browsing."
        }
    return {
        "success": False,
        "error": f"Failed to mirror root page from {url}"
    }


def extract_website(url, query=None, output_format="markdown"):
    """
    Extracts structured data, articles, headings, tables, or matching sections from a website.
    """
    if not requests or not BeautifulSoup:
        return {"success": False, "error": "requests and bs4 are required."}

    parsed = urlparse(url)
    if not parsed.scheme:
        url = "https://" + url

    headers = {
        "User-Agent": "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
    }
    try:
        res = requests.get(url, headers=headers, timeout=12)
        if res.status_code != 200:
            return {"success": False, "error": f"HTTP {res.status_code} while fetching {url}"}

        soup = BeautifulSoup(res.text, "html.parser")
        for tag in soup(["script", "style", "noscript", "svg", "form", "iframe", "nav", "footer"]):
            tag.extract()

        title = soup.title.string.strip() if soup.title and soup.title.string else ""
        meta_desc = ""
        meta_tag = soup.find("meta", attrs={"name": "description"}) or soup.find("meta", attrs={"property": "og:description"})
        if meta_tag and meta_tag.get("content"):
            meta_desc = meta_tag["content"].strip()

        sections = []
        for h in soup.find_all(["h1", "h2", "h3"]):
            heading_text = h.get_text(strip=True)
            if not heading_text:
                continue
            paras = []
            curr = h.find_next_sibling()
            while curr and curr.name not in ["h1", "h2", "h3"]:
                if curr.name in ["p", "li", "blockquote"]:
                    t = curr.get_text(strip=True)
                    if t:
                        paras.append(t)
                curr = curr.find_next_sibling()
            sections.append({"heading": heading_text, "level": h.name, "content": paras})

        tables = []
        for tbl in soup.find_all("table"):
            rows = []
            for tr in tbl.find_all("tr"):
                cells = [c.get_text(strip=True) for c in tr.find_all(["td", "th"])]
                if any(cells):
                    rows.append(cells)
            if rows:
                tables.append(rows)

        raw_text = soup.get_text(separator=" ", strip=True)
        emails = list(set(re.findall(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+', raw_text)))

        matched_sections = sections
        if query:
            q_clean = query.strip().lower()
            keywords = [k for k in q_clean.split() if len(k) > 2]
            if keywords:
                matched_sections = [
                    s for s in sections
                    if any(k in s["heading"].lower() or any(k in p.lower() for p in s["content"]) for k in keywords)
                ]

        if output_format == "json":
            return {
                "success": True,
                "title": title,
                "description": meta_desc,
                "url": url,
                "sections": matched_sections or sections,
                "tables": tables,
                "emails": emails
            }

        lines = [f"# {title or 'Website Extract'}"]
        if meta_desc:
            lines.append(f"> {meta_desc}\n")
        lines.append(f"**Source:** {url}\n")
        if emails:
            lines.append(f"**Contact Emails:** {', '.join(emails)}\n")

        target_list = matched_sections if matched_sections else sections
        for s in target_list:
            lvl = "#" * (int(s["level"][1]) + 1)
            lines.append(f"{lvl} {s['heading']}")
            for p in s["content"]:
                lines.append(p)
            lines.append("")

        if tables:
            lines.append("## Tables")
            for tbl in tables:
                if len(tbl) > 0:
                    lines.append("| " + " | ".join(tbl[0]) + " |")
                    lines.append("| " + " | ".join(["---"] * len(tbl[0])) + " |")
                    for r in tbl[1:]:
                        lines.append("| " + " | ".join(r) + " |")
                lines.append("")

        markdown_res = "\n".join(lines)
        if len(markdown_res.strip()) < 50:
            markdown_res = f"# {title}\n\n" + raw_text[:3000]

        return {"success": True, "title": title, "markdown": markdown_res}

    except Exception as e:
        return {"success": False, "error": str(e)}
