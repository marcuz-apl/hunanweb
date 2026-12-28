#!/usr/bin/env python3
"""
Archive hunanweb.wordpress.com (Western Canada Hunan Association) locally:
- Raw WordPress.com REST API v1.1 dumps (site, posts, pages, categories, tags, comments, VideoPress)
- Full-resolution media files (images, .mov/.mp4 videos, PDFs, and 21 VideoPress videos)
  with automatic recovery of expired hunan.ca and i0.wp.com Photon URLs
- Markdown (.md with YAML frontmatter) and standalone offline-browsable HTML (.html)
- Preserves original timestamps in metadata, filenames, and filesystem mtimes
- Resumable & idempotent (atomic .part downloads)
"""

from __future__ import annotations

import concurrent.futures
import email.utils
import hashlib
import html
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

import requests
import yaml
from bs4 import BeautifulSoup, NavigableString, Tag

SITE_HOST = "hunanweb.wordpress.com"
API_BASE = f"https://public-api.wordpress.com/rest/v1.1/sites/{SITE_HOST}"
VIDEOPRESS_API = "https://public-api.wordpress.com/rest/v1.1/videos"

ROOT_DIR = Path(__file__).resolve().parent
RAW_DIR = ROOT_DIR / "raw" / "api"
MEDIA_DIR = ROOT_DIR / "media"
CONTENT_POSTS_DIR = ROOT_DIR / "content" / "posts"
CONTENT_PAGES_DIR = ROOT_DIR / "content" / "pages"

MEDIA_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg", ".ico", ".tiff", ".tif",
    ".mp4", ".mov", ".m4v", ".webm", ".avi", ".wmv", ".ogv", ".mkv",
    ".mp3", ".wav", ".m4a", ".ogg", ".flac",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip",
}

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HunanWebArchiver/1.0"


def make_session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"User-Agent": USER_AGENT})
    adapter = requests.adapters.HTTPAdapter(pool_connections=16, pool_maxsize=16)
    s.mount("http://", adapter)
    s.mount("https://", adapter)
    return s


def fetch_json(session: requests.Session, url: str, retries: int = 3) -> dict[str, Any]:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            r = session.get(url, timeout=30)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            last_err = e
            if attempt < retries:
                time.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed to fetch JSON {url}: {last_err}")


def fetch_paginated(session: requests.Session, endpoint: str, list_key: str, extra_params: str = "") -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    page = 1
    while True:
        sep = "&" if "?" in endpoint else "?"
        url = f"{API_BASE}{endpoint}{sep}number=100&page={page}"
        if extra_params:
            url += f"&{extra_params}"
        data = fetch_json(session, url)
        batch = data.get(list_key) or []
        items.extend(batch)
        total = data.get("found", 0)
        if not batch or len(items) >= total:
            break
        page += 1
    return items


def sanitize_filename(name: str, max_len: int = 120) -> str:
    name = unquote(name)
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name)
    name = name.strip(" .")
    if not name:
        name = "file"
    if len(name) > max_len:
        stem, ext = os.path.splitext(name)
        name = stem[: max_len - len(ext)] + ext
    return name


def sanitize_slug(slug: str, post_id: int) -> str:
    slug = unquote(slug or "").strip()
    slug = re.sub(r'[<>:"/\\|?*\x00-\x1f\s]+', "-", slug)
    slug = re.sub(r"-{2,}", "-", slug).strip("-.")
    if not slug:
        slug = f"item-{post_id}"
    if len(slug) > 80:
        slug = slug[:80].rstrip("-.")
    return slug


def parse_iso_timestamp(iso_str: str | None) -> float | None:
    if not iso_str:
        return None
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        return dt.timestamp()
    except Exception:
        return None


def set_file_mtime(path: Path, ts: float | None) -> None:
    if ts is None or not path.exists():
        return
    try:
        os.utime(path, (ts, ts))
    except Exception:
        pass


def normalize_wp_media_url(raw_url: str) -> tuple[str, Path] | None:
    """
    Normalize WordPress / Photon / expired hunan.ca upload URLs to a canonical full-res URL
    and a deterministic local Path inside MEDIA_DIR.
    Returns (canonical_url, local_path) or None if not a downloadable media URL.
    """
    if not raw_url:
        return None
    url = html.unescape(raw_url.strip()).rstrip(").,;\"'")
    if not url.startswith(("http://", "https://")):
        return None

    parsed = urlparse(url)
    host = parsed.netloc.lower()
    path = parsed.path

    # Handle WordPress Photon CDN (i0.wp.com, i1.wp.com, i2.wp.com, i3.wp.com)
    if re.match(r"^i[0-3]\.wp\.com$", host):
        # Path is like /hunanweb.wordpress.com/wp-content/uploads/... or /hunan.ca/wp-content/uploads/...
        m = re.match(r"^/([^/]+)(/.*)$", path)
        if m:
            inner_host, inner_path = m.group(1).lower(), m.group(2)
            host = inner_host
            path = inner_path

    # Normalize hunan.ca / www.hunan.ca / hunanweb.files.wordpress.com
    if host in ("hunan.ca", "www.hunan.ca", "hunanweb.wordpress.com", "www.hunanweb.wordpress.com"):
        if "/wp-content/uploads/" in path:
            idx = path.index("/wp-content/uploads/")
            clean_path = path[idx:]
            # Strip trailing slash if any
            clean_path = clean_path.rstrip("/")
            if not os.path.splitext(clean_path)[1]:
                return None
            canonical = f"https://{SITE_HOST}{clean_path}"
            rel_parts = ["images"] + [sanitize_filename(seg) for seg in clean_path.lstrip("/").replace("wp-content/uploads/", "", 1).split("/") if seg]
            local_path = MEDIA_DIR.joinpath(*rel_parts)
            return canonical, local_path
        return None

    if host == "hunanweb.files.wordpress.com":
        clean_path = path.rstrip("/")
        if not clean_path.startswith("/wp-content/uploads/"):
            clean_path = "/wp-content/uploads" + clean_path
        if not os.path.splitext(clean_path)[1]:
            return None
        canonical = f"https://{SITE_HOST}{clean_path}"
        rel_parts = ["images"] + [sanitize_filename(seg) for seg in clean_path.lstrip("/").replace("wp-content/uploads/", "", 1).split("/") if seg]
        local_path = MEDIA_DIR.joinpath(*rel_parts)
        return canonical, local_path

    # Skip VideoPress embed scripts/iframes (handled separately via VideoPress API)
    if host in ("video.wordpress.com", "v0.wordpress.com", "videopress.com", "videos.files.wordpress.com"):
        return None

    # Any external direct image/media file embedded in <img> or <video>
    ext = os.path.splitext(path.lower())[1]
    if ext in MEDIA_EXTENSIONS:
        # Exclude obvious tracking pixels / WordPress emoji / gravatar icons if desired?
        # Keep everything except s.w.org emojis which are standard browser emojis
        if host in ("s.w.org", "s0.wp.com", "s1.wp.com", "s2.wp.com", "pixel.wp.com"):
            return None
        canonical = f"{parsed.scheme}://{parsed.netloc}{path}"
        h = hashlib.sha1(canonical.encode("utf-8")).hexdigest()[:10]
        fname = sanitize_filename(os.path.basename(path) or f"file{ext}")
        local_path = MEDIA_DIR / "external" / sanitize_filename(host) / f"{h}_{fname}"
        return canonical, local_path

    return None


def extract_videopress_guids(item: dict[str, Any]) -> list[str]:
    guids: list[str] = []
    content_html = item.get("content") or ""
    for m in re.finditer(
        r"https?://(?:video\.wordpress\.com|videopress\.com)/(?:embed|v)/([A-Za-z0-9]+)"
        r"|https?://videos\.files\.wordpress\.com/([A-Za-z0-9]+)/",
        content_html,
    ):
        g = m.group(1) or m.group(2)
        if g and g not in guids:
            guids.append(g)
    for att in (item.get("attachments") or {}).values():
        if isinstance(att, dict):
            g = att.get("videopress_guid")
            if g and g not in guids:
                guids.append(g)
    return guids


def collect_media_from_item(item: dict[str, Any]) -> tuple[dict[str, tuple[str, Path, float | None, str | None]], list[str], list[str]]:
    """
    Returns:
      - media_map: raw_or_canonical_url -> (canonical_download_url, local_path, fallback_mtime, fallback_raw_url)
      - videopress_guids: list of GUIDs
      - youtube_urls: list of YouTube URLs found
    """
    media_map: dict[str, tuple[str, Path, float | None, str | None]] = {}
    post_ts = parse_iso_timestamp(item.get("date"))
    content = item.get("content") or ""

    def register(raw_u: str, allow_external_only: bool = False) -> None:
        if not raw_u:
            return
        res = normalize_wp_media_url(raw_u)
        if not res:
            return
        canonical, local_path = res
        if allow_external_only and "external" not in local_path.parts:
            return
        # Map both raw URL and canonical URL
        fallback = html.unescape(raw_u.strip()) if html.unescape(raw_u.strip()) != canonical else None
        if canonical not in media_map:
            media_map[canonical] = (canonical, local_path, post_ts, fallback)

    # 1. Featured image
    if item.get("featured_image"):
        register(item["featured_image"])

    # 2. Attachments from API
    for att in (item.get("attachments") or {}).values():
        if isinstance(att, dict) and att.get("URL"):
            register(att["URL"])

    # 3. Parse HTML tags thoroughly
    soup = BeautifulSoup(content, "html.parser")
    for img in soup.find_all("img"):
        for attr in ("data-orig-file", "data-large-file", "data-medium-file", "src"):
            val = img.get(attr)
            if val:
                register(val)
        srcset = img.get("srcset")
        if srcset:
            for part in srcset.split(","):
                u = part.strip().split(" ")[0]
                if u:
                    register(u)

    for tag in soup.find_all(["video", "audio", "source"]):
        for attr in ("src", "poster"):
            val = tag.get(attr)
            if val:
                register(val)

    for a in soup.find_all("a", href=True):
        href = a["href"]
        # Download any linked /wp-content/uploads/ file (images, videos, PDFs, docs)
        if "/wp-content/uploads/" in href or "files.wordpress.com" in href:
            register(href)

    # Also catch any stray /wp-content/uploads/ URLs in JSON/data attributes (e.g. galleries)
    for m in re.findall(r'https?://[^\s"\'<>\\]+', content):
        if "/wp-content/uploads/" in m or "files.wordpress.com" in m:
            register(m)

    vp_guids = extract_videopress_guids(item)

    yt_urls: list[str] = []
    for m in re.findall(r'https?://(?:www\.)?(?:youtube\.com/[^\s"\'<>\\]+|youtu\.be/[^\s"\'<>\\]+)', content):
        u = html.unescape(m).rstrip(").,;\"'")
        if u not in yt_urls:
            yt_urls.append(u)

    return media_map, vp_guids, yt_urls


def download_file(
    session: requests.Session,
    url: str,
    dest: Path,
    fallback_mtime: float | None = None,
    fallback_url: str | None = None,
    retries: int = 3,
) -> dict[str, Any]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        return {
            "url": url,
            "local_path": str(dest.relative_to(ROOT_DIR)).replace("\\", "/"),
            "status": "cached",
            "bytes": dest.stat().st_size,
        }

    urls_to_try = [url]
    if fallback_url and fallback_url != url:
        urls_to_try.append(fallback_url)

    last_err = ""
    for candidate in urls_to_try:
        for attempt in range(1, retries + 1):
            part = dest.with_suffix(dest.suffix + ".part")
            try:
                with session.get(candidate, stream=True, timeout=(15, 120)) as r:
                    if r.status_code == 404:
                        last_err = f"404 Not Found ({candidate})"
                        break  # don't retry 404 on same candidate
                    r.raise_for_status()
                    expected_len = r.headers.get("Content-Length")
                    total = 0
                    with open(part, "wb") as f:
                        for chunk in r.iter_content(chunk_size=65536):
                            if chunk:
                                f.write(chunk)
                                total += len(chunk)
                    if expected_len and expected_len.isdigit() and total != int(expected_len):
                        raise IOError(f"Truncated download: got {total}, expected {expected_len}")
                    part.replace(dest)

                    # Set mtime from server Last-Modified header or fallback post timestamp
                    mtime = fallback_mtime
                    lm = r.headers.get("Last-Modified")
                    if lm:
                        try:
                            mtime = email.utils.parsedate_to_datetime(lm).timestamp()
                        except Exception:
                            pass
                    set_file_mtime(dest, mtime)
                    return {
                        "url": candidate,
                        "local_path": str(dest.relative_to(ROOT_DIR)).replace("\\", "/"),
                        "status": "downloaded",
                        "bytes": total,
                    }
            except Exception as e:
                last_err = f"{e} ({candidate})"
                if part.exists():
                    try:
                        part.unlink()
                    except Exception:
                        pass
                if attempt < retries:
                    time.sleep(1.5 * attempt)

    return {
        "url": url,
        "local_path": str(dest.relative_to(ROOT_DIR)).replace("\\", "/"),
        "status": "failed",
        "error": last_err,
        "bytes": 0,
    }


def rel_url(from_file: Path, to_file: Path) -> str:
    return os.path.relpath(to_file, from_file.parent).replace("\\", "/")


def rewrite_html_for_offline(
    content_html: str,
    target_file: Path,
    downloaded_map: dict[str, Path],
    vp_local_map: dict[str, dict[str, Path | str]],
    permalink_map: dict[str, Path],
) -> BeautifulSoup:
    soup = BeautifulSoup(content_html or "", "html.parser")

    def resolve_local(raw_u: str | None) -> str | None:
        if not raw_u:
            return None
        res = normalize_wp_media_url(raw_u)
        if not res:
            return None
        canonical, expected_path = res
        local_path = downloaded_map.get(canonical)
        if local_path and local_path.exists():
            return rel_url(target_file, local_path)
        if expected_path.exists():
            return rel_url(target_file, expected_path)
        return None

    def resolve_vp_guid(url_str: str | None) -> str | None:
        if not url_str:
            return None
        m = re.search(
            r"https?://(?:video\.wordpress\.com|videopress\.com)/(?:embed|v)/([A-Za-z0-9]+)"
            r"|https?://videos\.files\.wordpress\.com/([A-Za-z0-9]+)/",
            url_str,
        )
        return (m.group(1) or m.group(2)) if m else None

    # 1. Replace VideoPress iframes with local HTML5 <video>
    for iframe in list(soup.find_all("iframe")):
        guid = resolve_vp_guid(iframe.get("src"))
        if guid:
            vp_info = vp_local_map.get(guid)
            if vp_info and isinstance(vp_info.get("video"), Path) and vp_info["video"].exists():
                video_tag = soup.new_tag("video", controls="", preload="metadata")
                video_tag["style"] = "max-width:100%; height:auto; display:block; margin:1rem auto; border-radius:6px; background:#000;"
                if isinstance(vp_info.get("poster"), Path) and vp_info["poster"].exists():
                    video_tag["poster"] = rel_url(target_file, vp_info["poster"])
                src_tag = soup.new_tag("source", src=rel_url(target_file, vp_info["video"]), type="video/mp4")
                video_tag.append(src_tag)
                iframe.replace_with(video_tag)

    # Remove WordPress VideoPress external helper <script> tags
    for script in list(soup.find_all("script")):
        src = script.get("src") or ""
        if "videopress" in src or "v0.wordpress.com" in src or "video.wordpress.com" in src:
            script.decompose()

    # Make VideoPress wrapper divs responsive
    for div in soup.find_all("div", class_="video-player"):
        div["style"] = "max-width:100%; margin:1rem 0;"

    # 2. Rewrite <img> tags to local full-res images (including VideoPress fallback posters)
    for img in soup.find_all("img"):
        vp_guid = resolve_vp_guid(img.get("src"))
        if vp_guid:
            vp_info = vp_local_map.get(vp_guid)
            if vp_info and isinstance(vp_info.get("poster"), Path) and vp_info["poster"].exists():
                img["src"] = rel_url(target_file, vp_info["poster"])
                continue
        # Prefer data-orig-file or src
        chosen = None
        for attr in ("data-orig-file", "data-large-file", "src"):
            loc = resolve_local(img.get(attr))
            if loc:
                chosen = loc
                break
        if chosen:
            img["src"] = chosen
            for rm_attr in ("srcset", "sizes", "data-orig-file", "data-large-file", "data-medium-file", "data-permalink"):
                if rm_attr in img.attrs:
                    del img.attrs[rm_attr]
            img["loading"] = "lazy"

    # 3. Rewrite <video>, <audio>, <source> tags (both wp-content uploads and VideoPress)
    for tag in soup.find_all(["video", "audio", "source"]):
        for attr in ("src", "poster"):
            raw_val = tag.get(attr)
            vp_guid = resolve_vp_guid(raw_val)
            if vp_guid:
                vp_info = vp_local_map.get(vp_guid)
                if vp_info:
                    key = "poster" if attr == "poster" else "video"
                    target_p = vp_info.get(key)
                    if isinstance(target_p, Path) and target_p.exists():
                        tag[attr] = rel_url(target_file, target_p)
                        if tag.name == "source" and attr == "src":
                            tag["type"] = "video/mp4"
                        continue
            loc = resolve_local(raw_val)
            if loc:
                tag[attr] = loc
        if tag.name == "video":
            tag["style"] = "max-width:100%; height:auto; border-radius:6px; background:#000;"
            for rm_attr in ("width", "height"):
                if rm_attr in tag.attrs:
                    del tag.attrs[rm_attr]

    # 4. Rewrite <a> links pointing to local media or internal archived posts
    for a in soup.find_all("a", href=True):
        href = a["href"]
        loc = resolve_local(href)
        if loc:
            a["href"] = loc
            continue
        # Rewrite internal post/page links
        parsed = urlparse(href)
        if parsed.netloc.lower() in (SITE_HOST, "hunan.ca", "www.hunan.ca"):
            clean_path = parsed.path.rstrip("/")
            if clean_path in permalink_map:
                a["href"] = rel_url(target_file, permalink_map[clean_path])

    return soup


def html_to_markdown(soup: BeautifulSoup) -> str:
    """Clean, readable Markdown converter preserving CJK text, images, videos, links, lists, headings."""
    def render(node: Any, list_depth: int = 0) -> str:
        if isinstance(node, NavigableString):
            text = str(node)
            # Collapse internal newlines/tabs into single spaces inside inline text
            return re.sub(r"[ \t\r\n]+", " ", text)
        if not isinstance(node, Tag):
            return ""
        name = node.name.lower()
        if name in ("script", "style"):
            return ""

        inner = "".join(render(c, list_depth) for c in node.children)

        if name in ("h1", "h2", "h3", "h4", "h5", "h6"):
            level = int(name[1])
            txt = inner.strip()
            return f"\n\n{'#' * level} {txt}\n\n" if txt else ""
        if name == "br":
            return "  \n"
        if name == "hr":
            return "\n\n---\n\n"
        if name in ("strong", "b"):
            txt = inner.strip()
            return f"**{txt}**" if txt else ""
        if name in ("em", "i"):
            txt = inner.strip()
            return f"*{txt}*" if txt else ""
        if name == "code":
            txt = inner.strip()
            return f"`{txt}`" if txt else ""
        if name == "pre":
            txt = node.get_text()
            return f"\n\n```\n{txt.strip()}\n```\n\n"
        if name == "blockquote":
            lines = [line.strip() for line in inner.strip().splitlines() if line.strip()]
            return "\n\n" + "\n".join(f"> {line}" for line in lines) + "\n\n" if lines else ""
        if name == "img":
            src = node.get("src") or ""
            alt = (node.get("alt") or "").replace("[", "(").replace("]", ")")
            return f"\n\n![{alt}]({src})\n\n" if src else ""
        if name == "video":
            src = node.get("src")
            if not src:
                s = node.find("source")
                if s:
                    src = s.get("src")
            poster = node.get("poster")
            if src:
                poster_attr = f' poster="{poster}"' if poster else ""
                return f'\n\n<video controls src="{src}"{poster_attr}></video>\n\n'
            return ""
        if name == "iframe":
            src = node.get("src") or ""
            return f"\n\n[Embedded content]({src})\n\n" if src else ""
        if name == "a":
            href = node.get("href") or ""
            txt = inner.strip()
            if not href:
                return txt
            if not txt:
                return f"<{href}>"
            # If the anchor only wraps an image, keep image markdown clean
            if txt.startswith("![") and txt.endswith(")"):
                return f"\n\n[{txt}]({href})\n\n"
            return f"[{txt}]({href})"
        if name in ("ul", "ol"):
            out = []
            idx = 1
            for li in node.find_all("li", recursive=False):
                li_txt = "".join(render(c, list_depth + 1) for c in li.children).strip()
                li_txt = re.sub(r"\n{2,}", "\n" + "  " * (list_depth + 1), li_txt)
                prefix = f"{idx}. " if name == "ol" else "- "
                out.append("  " * list_depth + prefix + li_txt)
                idx += 1
            return "\n\n" + "\n".join(out) + "\n\n" if out else ""
        if name == "figcaption":
            txt = inner.strip()
            return f"\n*{txt}*\n\n" if txt else ""
        if name in ("p", "div", "figure", "section", "article"):
            txt = inner.strip()
            return f"\n\n{txt}\n\n" if txt else ""
        if name == "table":
            rows = []
            for tr in node.find_all("tr"):
                cells = [re.sub(r"\s+", " ", c.get_text(" ", strip=True)).replace("|", "\\|") for c in tr.find_all(["th", "td"])]
                if cells:
                    rows.append("| " + " | ".join(cells) + " |")
            if len(rows) >= 1:
                col_count = rows[0].count("|") - 1
                sep = "| " + " | ".join(["---"] * max(1, col_count)) + " |"
                rows.insert(1, sep)
                return "\n\n" + "\n".join(rows) + "\n\n"
            return ""
        return inner

    md = render(soup)
    md = re.sub(r"\n{3,}", "\n\n", md).strip()
    return md + "\n"


def build_offline_html_doc(
    item: dict[str, Any],
    body_html: str,
    featured_rel: str | None,
    comments: list[dict[str, Any]],
    index_rel: str,
    item_type: str,
) -> str:
    title = html.unescape(item.get("title") or "(Untitled)")
    date_str = item.get("date") or ""
    modified_str = item.get("modified") or ""
    author = (item.get("author") or {}).get("name") or ""
    cats = list((item.get("categories") or {}).keys())
    tags = list((item.get("tags") or {}).keys())
    orig_url = item.get("URL") or ""

    meta_parts = [f"Published: <strong>{html.escape(date_str)}</strong>"]
    if modified_str and modified_str != date_str:
        meta_parts.append(f"Modified: {html.escape(modified_str)}")
    if author:
        meta_parts.append(f"Author: {html.escape(author)}")
    if cats:
        meta_parts.append("Categories: " + ", ".join(html.escape(c) for c in cats))
    if tags:
        meta_parts.append("Tags: " + ", ".join(html.escape(t) for t in tags))

    featured_block = ""
    if featured_rel and featured_rel not in body_html:
        featured_block = f'<figure class="featured"><img src="{html.escape(featured_rel)}" alt="Featured image"></figure>'

    comments_block = ""
    if comments:
        c_html = []
        for c in comments:
            c_author = html.escape((c.get("author") or {}).get("name") or "Anonymous")
            c_date = html.escape(c.get("date") or "")
            c_body = c.get("content") or ""
            c_html.append(f'<div class="comment"><div class="comment-meta"><strong>{c_author}</strong> · {c_date}</div>{c_body}</div>')
        comments_block = f'<section class="comments"><h2>Comments ({len(comments)})</h2>' + "\n".join(c_html) + "</section>"

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} — Western Canada Hunan Association Archive</title>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.75; color: #222; background: #fafafa; margin: 0; padding: 24px 16px; }}
  .container {{ max-width: 860px; margin: 0 auto; background: #fff; padding: 32px 36px; border-radius: 10px; box-shadow: 0 2px 12px rgba(0,0,0,.06); }}
  .nav {{ margin-bottom: 18px; font-size: 14px; }}
  .nav a {{ color: #0b66c3; text-decoration: none; }}
  .nav a:hover {{ text-decoration: underline; }}
  h1 {{ margin: 0 0 12px; line-height: 1.3; font-size: 1.85rem; }}
  .meta {{ color: #555; font-size: 13.5px; border-bottom: 1px solid #eee; padding-bottom: 14px; margin-bottom: 24px; }}
  .meta div {{ margin: 3px 0; }}
  .content img {{ max-width: 100%; height: auto; border-radius: 4px; }}
  .content figure {{ margin: 1.2em 0; text-align: center; }}
  .content figcaption {{ font-size: 13px; color: #666; margin-top: 6px; }}
  .content video {{ max-width: 100%; height: auto; }}
  .featured img {{ max-width: 100%; height: auto; border-radius: 6px; margin-bottom: 16px; }}
  .wp-block-gallery, .gallery {{ display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }}
  .comments {{ margin-top: 36px; border-top: 2px solid #eee; padding-top: 20px; }}
  .comment {{ background: #f7f8fa; padding: 12px 16px; border-radius: 6px; margin-bottom: 12px; }}
  .comment-meta {{ font-size: 13px; color: #555; margin-bottom: 6px; }}
  .orig {{ font-size: 12.5px; color: #777; margin-top: 32px; border-top: 1px solid #eee; padding-top: 12px; word-break: break-all; }}
</style>
</head>
<body>
<article class="container">
  <div class="nav"><a href="{html.escape(index_rel)}">← Back to Archive Index</a> · <span>{html.escape(item_type.title())} #{item.get('ID')}</span></div>
  <h1>{html.escape(title)}</h1>
  <div class="meta">
    <div>{" · ".join(meta_parts)}</div>
  </div>
  {featured_block}
  <div class="content">
{body_html}
  </div>
  {comments_block}
  <div class="orig">Original WordPress URL: <a href="{html.escape(orig_url)}">{html.escape(orig_url)}</a></div>
</article>
</body>
</html>
"""


def build_index_html(
    site: dict[str, Any],
    post_entries: list[dict[str, Any]],
    page_entries: list[dict[str, Any]],
    stats: dict[str, Any],
) -> str:
    site_name = html.escape(site.get("name") or "Western Canada Hunan Association")

    def render_rows(entries: list[dict[str, Any]]) -> str:
        rows = []
        for e in entries:
            cats = ", ".join(e["categories"])
            rows.append(
                f'<tr data-search="{html.escape((e["title"] + " " + e["date"] + " " + cats).lower())}">'
                f'<td class="date">{html.escape(e["date"][:10])}</td>'
                f'<td><a href="{html.escape(e["html_path"])}">{html.escape(e["title"])}</a></td>'
                f'<td class="cats">{html.escape(cats)}</td>'
                f'<td class="links"><a href="{html.escape(e["html_path"])}">HTML</a> · <a href="{html.escape(e["md_path"])}">MD</a></td>'
                f'</tr>'
            )
        return "\n".join(rows)

    size_mb = stats["total_media_bytes"] / (1024 * 1024)
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{site_name} — Offline Archive</title>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; color: #222; background: #f5f6f8; margin: 0; padding: 24px 16px; }}
  .wrap {{ max-width: 1020px; margin: 0 auto; background: #fff; padding: 28px 32px; border-radius: 10px; box-shadow: 0 2px 12px rgba(0,0,0,.06); }}
  h1 {{ margin: 0 0 6px; }}
  .sub {{ color: #555; margin-bottom: 20px; font-size: 14px; }}
  .stats {{ display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }}
  .stat {{ background: #f1f5f9; padding: 10px 14px; border-radius: 8px; font-size: 13.5px; }}
  .stat strong {{ font-size: 16px; color: #0b66c3; }}
  #filter {{ width: 100%; box-sizing: border-box; padding: 10px 14px; font-size: 15px; border: 1px solid #d0d7de; border-radius: 8px; margin-bottom: 18px; }}
  table {{ width: 100%; border-collapse: collapse; margin-bottom: 28px; }}
  th, td {{ text-align: left; padding: 9px 10px; border-bottom: 1px solid #eee; font-size: 14.5px; }}
  th {{ background: #fafafa; color: #444; font-size: 13px; text-transform: uppercase; letter-spacing: .03em; }}
  td.date {{ white-space: nowrap; color: #555; font-family: ui-monospace, Consolas, monospace; font-size: 13.5px; }}
  td.cats {{ color: #666; font-size: 13px; }}
  td.links {{ white-space: nowrap; font-size: 13px; }}
  a {{ color: #0b66c3; text-decoration: none; }}
  a:hover {{ text-decoration: underline; }}
</style>
</head>
<body>
<div class="wrap">
  <h1>{site_name} — Offline Archive</h1>
  <div class="sub">Archived from <code>https://{SITE_HOST}</code> on {datetime.now().strftime('%Y-%m-%d %H:%M')}</div>
  <div class="stats">
    <div class="stat"><strong>{stats['posts_count']}</strong> Posts</div>
    <div class="stat"><strong>{stats['pages_count']}</strong> Pages</div>
    <div class="stat"><strong>{stats['comments_count']}</strong> Comments</div>
    <div class="stat"><strong>{stats['media_ok']}</strong> Media Files ({size_mb:.1f} MB)</div>
    <div class="stat"><strong>{stats['videopress_ok']}</strong> VideoPress Videos</div>
  </div>
  <input id="filter" type="search" placeholder="Filter posts & pages by title, date (YYYY-MM), or category...">

  <h2>Pages ({len(page_entries)})</h2>
  <table>
    <thead><tr><th>Date</th><th>Title</th><th>Categories</th><th>Files</th></tr></thead>
    <tbody>
{render_rows(page_entries)}
    </tbody>
  </table>

  <h2>Posts ({len(post_entries)})</h2>
  <table>
    <thead><tr><th>Date</th><th>Title</th><th>Categories</th><th>Files</th></tr></thead>
    <tbody>
{render_rows(post_entries)}
    </tbody>
  </table>
</div>
<script>
const input = document.getElementById('filter');
input.addEventListener('input', () => {{
  const q = input.value.trim().toLowerCase();
  document.querySelectorAll('tbody tr').forEach(tr => {{
    tr.style.display = !q || tr.dataset.search.includes(q) ? '' : 'none';
  }});
}});
</script>
</body>
</html>
"""


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    CONTENT_POSTS_DIR.mkdir(parents=True, exist_ok=True)
    CONTENT_PAGES_DIR.mkdir(parents=True, exist_ok=True)

    session = make_session()

    print("[1/5] Fetching site metadata, posts, pages, categories, tags, comments...")
    site = fetch_json(session, API_BASE)
    posts = fetch_paginated(session, "/posts/", "posts", "type=post")
    pages = fetch_paginated(session, "/posts/", "posts", "type=page")
    categories = fetch_paginated(session, "/categories", "categories")
    tags = fetch_paginated(session, "/tags", "tags")
    comments = fetch_paginated(session, "/comments", "comments")

    for fname, obj in [
        ("site.json", site),
        ("posts.json", posts),
        ("pages.json", pages),
        ("categories.json", categories),
        ("tags.json", tags),
        ("comments.json", comments),
    ]:
        (RAW_DIR / fname).write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"      Fetched {len(posts)} posts, {len(pages)} pages, {len(categories)} categories, {len(tags)} tags, {len(comments)} comments.")

    # Index comments by post ID
    comments_by_post: dict[int, list[dict[str, Any]]] = {}
    for c in comments:
        pid = (c.get("post") or {}).get("ID")
        if pid is not None:
            comments_by_post.setdefault(int(pid), []).append(c)

    print("[2/5] Scanning posts & pages for media URLs and VideoPress embeds...")
    all_media: dict[str, tuple[str, Path, float | None, str | None]] = {}
    all_vp_guids: set[str] = set()
    all_youtube: set[str] = set()

    for item in posts + pages:
        m_map, vp_guids, yt_urls = collect_media_from_item(item)
        for k, v in m_map.items():
            if k not in all_media:
                all_media[k] = v
        all_vp_guids.update(vp_guids)
        all_youtube.update(yt_urls)

    print(f"      Found {len(all_media)} unique media files, {len(all_vp_guids)} VideoPress videos, {len(all_youtube)} YouTube URLs.")

    # Fetch VideoPress metadata
    print("[3/5] Fetching VideoPress metadata and queuing videos + posters...")
    vp_meta: dict[str, Any] = {}
    vp_local_map: dict[str, dict[str, Path | str]] = {}
    vp_downloads: list[tuple[str, Path, float | None, str | None]] = []

    for guid in sorted(all_vp_guids):
        try:
            vd = fetch_json(session, f"{VIDEOPRESS_API}/{guid}")
            vp_meta[guid] = vd
            vp_dir = MEDIA_DIR / "video" / guid
            vp_ts = parse_iso_timestamp(vd.get("upload_date"))
            orig_url = vd.get("original") or ""
            files = vd.get("files") or {}
            base_url = (vd.get("file_url_base") or {}).get("https") or f"https://videos.files.wordpress.com/{guid}/"
            if not base_url.endswith("/"):
                base_url += "/"
            # Prefer untouched original if it is already .mp4; otherwise use highest-quality HD .mp4 for browser playback
            video_url = orig_url if orig_url.lower().endswith(".mp4") else ""
            if not video_url:
                for q in ("hd", "dvd", "std", "avc_240p"):
                    if isinstance(files.get(q), dict) and files[q].get("mp4"):
                        video_url = base_url + files[q]["mp4"].lstrip("/")
                        break
            if not video_url:
                video_url = orig_url
            entry: dict[str, Path | str] = {"title": vd.get("title") or guid}
            if video_url:
                vname = sanitize_filename(os.path.basename(urlparse(video_url).path) or f"{guid}.mp4")
                vpath = vp_dir / vname
                entry["video"] = vpath
                vp_downloads.append((video_url, vpath, vp_ts, orig_url if orig_url != video_url else None))
            # Also keep original .mov if it was not already archived under wp-content/uploads
            if orig_url and orig_url != video_url:
                oname = sanitize_filename(os.path.basename(urlparse(orig_url).path))
                already_in_uploads = any(p.name.lower() == oname.lower() for (_, p, _, _) in all_media.values())
                if not already_in_uploads:
                    opath = vp_dir / oname
                    vp_downloads.append((orig_url, opath, vp_ts, None))
            poster_url = vd.get("poster")
            if poster_url:
                pname = sanitize_filename(os.path.basename(urlparse(poster_url).path) or f"{guid}_poster.jpg")
                ppath = vp_dir / pname
                entry["poster"] = ppath
                vp_downloads.append((poster_url, ppath, vp_ts, None))
            vp_local_map[guid] = entry
        except Exception as e:
            vp_meta[guid] = {"error": str(e)}
            print(f"      [WARN] VideoPress {guid} metadata failed: {e}")

    (RAW_DIR / "videopress.json").write_text(json.dumps(vp_meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # Download all media + VideoPress files concurrently
    download_jobs: list[tuple[str, Path, float | None, str | None]] = list(all_media.values()) + vp_downloads
    # Deduplicate by destination path
    unique_jobs: dict[Path, tuple[str, Path, float | None, str | None]] = {}
    for job in download_jobs:
        if job[1] not in unique_jobs:
            unique_jobs[job[1]] = job

    print(f"[4/5] Downloading {len(unique_jobs)} unique files (8 workers)...")
    results: list[dict[str, Any]] = []
    done = 0
    total_jobs = len(unique_jobs)

    def worker(job: tuple[str, Path, float | None, str | None]) -> dict[str, Any]:
        return download_file(session, job[0], job[1], job[2], job[3])

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for res in ex.map(worker, unique_jobs.values()):
            results.append(res)
            done += 1
            if done % 50 == 0 or done == total_jobs or res["status"] == "failed":
                tag = "FAIL" if res["status"] == "failed" else res["status"].upper()
                if res["status"] == "failed":
                    print(f"      [{done}/{total_jobs}] FAIL {res['url']} -> {res.get('error')}")
                else:
                    print(f"      [{done}/{total_jobs}] {tag} ({res['bytes']:,} bytes) {res['local_path']}")

    downloaded_map: dict[str, Path] = {}
    for canonical, (_, local_path, _, _) in all_media.items():
        if local_path.exists() and local_path.stat().st_size > 0:
            downloaded_map[canonical] = local_path

    # Precompute target HTML paths for internal permalink rewriting
    permalink_map: dict[str, Path] = {}
    item_targets: dict[int, tuple[Path, Path]] = {}

    def compute_paths(item: dict[str, Any], out_dir: Path) -> tuple[Path, Path]:
        pid = int(item["ID"])
        date_prefix = (item.get("date") or "0000-00-00")[:10]
        slug = sanitize_slug(item.get("slug") or "", pid)
        stem = f"{date_prefix}-{pid}-{slug}"
        md_path = out_dir / f"{stem}.md"
        html_path = out_dir / f"{stem}.html"
        item_targets[pid] = (md_path, html_path)
        orig_url = item.get("URL") or ""
        if orig_url:
            p_path = urlparse(orig_url).path.rstrip("/")
            if p_path:
                permalink_map[p_path] = html_path
        return md_path, html_path

    for p in posts:
        compute_paths(p, CONTENT_POSTS_DIR)
    for pg in pages:
        compute_paths(pg, CONTENT_PAGES_DIR)

    print("[5/5] Generating Markdown (.md), offline HTML (.html), and index.html...")
    post_entries: list[dict[str, Any]] = []
    page_entries: list[dict[str, Any]] = []

    def export_items(items: list[dict[str, Any]], item_type: str, entries_out: list[dict[str, Any]]) -> None:
        # Sort newest first
        sorted_items = sorted(items, key=lambda x: x.get("date") or "", reverse=True)
        for item in sorted_items:
            pid = int(item["ID"])
            md_path, html_path = item_targets[pid]
            post_ts = parse_iso_timestamp(item.get("date"))

            # Rewrite HTML for offline browsing
            offline_soup = rewrite_html_for_offline(
                item.get("content") or "",
                html_path,
                downloaded_map,
                vp_local_map,
                permalink_map,
            )

            # Featured image local path
            featured_rel = None
            if item.get("featured_image"):
                f_res = normalize_wp_media_url(item["featured_image"])
                if f_res and f_res[1].exists():
                    featured_rel = rel_url(html_path, f_res[1])

            # Local attachment paths
            local_attachments = []
            for att in (item.get("attachments") or {}).values():
                if isinstance(att, dict) and att.get("URL"):
                    a_res = normalize_wp_media_url(att["URL"])
                    if a_res and a_res[1].exists():
                        local_attachments.append(rel_url(md_path, a_res[1]))

            # Write standalone offline HTML
            item_comments = comments_by_post.get(pid, [])
            full_html = build_offline_html_doc(
                item=item,
                body_html=str(offline_soup),
                featured_rel=featured_rel,
                comments=item_comments,
                index_rel=rel_url(html_path, ROOT_DIR / "index.html"),
                item_type=item_type,
            )
            html_path.write_text(full_html, encoding="utf-8")
            set_file_mtime(html_path, post_ts)

            # Write Markdown with YAML frontmatter
            frontmatter: dict[str, Any] = {
                "id": pid,
                "type": item_type,
                "title": html.unescape(item.get("title") or ""),
                "date": item.get("date") or "",
                "modified": item.get("modified") or "",
                "slug": item.get("slug") or "",
                "status": item.get("status") or "",
                "author": (item.get("author") or {}).get("name") or "",
                "categories": list((item.get("categories") or {}).keys()),
                "tags": list((item.get("tags") or {}).keys()),
                "original_url": item.get("URL") or "",
            }
            if featured_rel:
                frontmatter["featured_image"] = featured_rel
            if local_attachments:
                frontmatter["attachments"] = sorted(set(local_attachments))

            yaml_header = yaml.safe_dump(frontmatter, allow_unicode=True, sort_keys=False)
            md_body = html_to_markdown(offline_soup)
            md_content = f"---\n{yaml_header}---\n\n# {frontmatter['title']}\n\n{md_body}"
            md_path.write_text(md_content, encoding="utf-8")
            set_file_mtime(md_path, post_ts)

            entries_out.append({
                "id": pid,
                "title": frontmatter["title"] or "(Untitled)",
                "date": frontmatter["date"],
                "categories": frontmatter["categories"],
                "html_path": str(html_path.relative_to(ROOT_DIR)).replace("\\", "/"),
                "md_path": str(md_path.relative_to(ROOT_DIR)).replace("\\", "/"),
            })

    export_items(posts, "post", post_entries)
    export_items(pages, "page", page_entries)

    failed = [r for r in results if r["status"] == "failed"]
    ok = [r for r in results if r["status"] in ("downloaded", "cached")]
    total_bytes = sum(r["bytes"] for r in ok)
    vp_ok = sum(1 for v in vp_local_map.values() if isinstance(v.get("video"), Path) and v["video"].exists())

    stats = {
        "archived_at": datetime.now().isoformat(),
        "site_url": f"https://{SITE_HOST}",
        "site_name": site.get("name"),
        "posts_count": len(posts),
        "pages_count": len(pages),
        "categories_count": len(categories),
        "tags_count": len(tags),
        "comments_count": len(comments),
        "media_total_jobs": len(unique_jobs),
        "media_ok": len(ok),
        "media_failed": len(failed),
        "videopress_total": len(all_vp_guids),
        "videopress_ok": vp_ok,
        "total_media_bytes": total_bytes,
        "youtube_urls": sorted(all_youtube),
        "failures": failed,
    }

    (ROOT_DIR / "index.html").write_text(
        build_index_html(site, post_entries, page_entries, stats),
        encoding="utf-8",
    )
    (ROOT_DIR / "archive_manifest.json").write_text(
        json.dumps(stats, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print("\n=== ARCHIVE SUMMARY ===")
    print(f"Posts:            {stats['posts_count']}")
    print(f"Pages:            {stats['pages_count']}")
    print(f"Comments:         {stats['comments_count']}")
    print(f"Media downloaded: {stats['media_ok']} / {stats['media_total_jobs']} ({total_bytes / (1024*1024):.1f} MB)")
    print(f"VideoPress OK:    {stats['videopress_ok']} / {stats['videopress_total']}")
    print(f"Failed downloads: {stats['media_failed']}")
    print(f"YouTube embeds:   {len(stats['youtube_urls'])}")
    return 0 if not failed else 2


if __name__ == "__main__":
    sys.exit(main())
