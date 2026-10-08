from html import escape
from typing import Optional

DEFAULT_BRAND_NAME = "Dinoko Pirates"


def _clean_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    return url.rstrip("?")


def _value(brand, key: str):
    if isinstance(brand, dict):
        return brand.get(key)
    return getattr(brand, key, None)


def _short(text: str, limit: int) -> str:
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "\u2026"


def _e(value: str) -> str:
    return escape(value, quote=True)


def render_share_page(post, brand) -> str:
    brand_name = (_value(brand, "display_name") or DEFAULT_BRAND_NAME).strip() or DEFAULT_BRAND_NAME
    brand_photo = _clean_url(_value(brand, "photo_url"))
    caption = (post.caption or "").strip()
    media_url = _clean_url(post.media_url)
    thumb_url = _clean_url(getattr(post, "thumbnail_url", None))
    is_video = getattr(post, "media_type", "image") == "video"
    photo_urls = [u for u in (_clean_url(x) for x in (getattr(post, "media_urls", None) or [])) if u]
    photo_count = len(photo_urls)

    preview_image = (thumb_url or brand_photo) if is_video else (media_url or brand_photo)
    if caption:
        description = _short(caption, 200)
    elif photo_count > 1:
        description = "New post from " + brand_name + " (" + str(photo_count) + " photos)"
    else:
        description = "New post from " + brand_name

    meta = [
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="' + _e(brand_name) + '">',
        '<meta property="og:title" content="' + _e(brand_name) + '">',
        '<meta property="og:description" content="' + _e(description) + '">',
        '<meta name="description" content="' + _e(description) + '">',
    ]
    if preview_image:
        meta.append('<meta property="og:image" content="' + _e(preview_image) + '">')
        meta.append('<meta name="twitter:card" content="summary_large_image">')
        meta.append('<meta name="twitter:image" content="' + _e(preview_image) + '">')
    else:
        meta.append('<meta name="twitter:card" content="summary">')
    meta.append('<meta name="twitter:title" content="' + _e(brand_name) + '">')
    meta.append('<meta name="twitter:description" content="' + _e(description) + '">')

    header_photo = ""
    if brand_photo:
        header_photo = '<img class="avatar" src="' + _e(brand_photo) + '" alt="">'

    count_html = ""
    if photo_count > 1:
        count_html = '<span class="count">' + str(photo_count) + " photos</span>"

    media_html = ""
    if media_url and is_video:
        poster = ' poster="' + _e(thumb_url) + '"' if thumb_url else ""
        media_html = (
            '<video class="media" controls playsinline preload="metadata"'
            + poster
            + ' src="'
            + _e(media_url)
            + '"></video>'
        )
    elif photo_count > 1:
        media_html = "".join(
            '<img class="media" src="' + _e(u) + '" alt="" loading="' + ("eager" if i == 0 else "lazy") + '">'
            for i, u in enumerate(photo_urls)
        )
    elif media_url:
        media_html = '<img class="media" src="' + _e(media_url) + '" alt="">'

    caption_html = '<p class="caption">' + _e(caption) + "</p>" if caption else ""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{_e(brand_name)}</title>
{chr(10).join(meta)}
<style>
  body {{ margin: 0; background: #000; color: #D1D5DB; font-family: -apple-system, Segoe UI, Roboto, sans-serif; }}
  .wrap {{ max-width: 560px; margin: 0 auto; padding: 16px; }}
  .card {{ background: #161616; border-radius: 14px; overflow: hidden; }}
  .head {{ display: flex; align-items: center; gap: 10px; padding: 12px; }}
  .avatar {{ width: 36px; height: 36px; border-radius: 18px; object-fit: cover; }}
  .name {{ font-size: 15px; font-weight: 600; }}
  .count {{ margin-left: auto; font-size: 12px; color: #6B7280; }}
  .media {{ display: block; width: 100%; background: #000; }}
  .media + .media {{ margin-top: 2px; }}
  .caption {{ margin: 0; padding: 12px; font-size: 15px; line-height: 1.45; white-space: pre-wrap; }}
  .foot {{ text-align: center; color: #6B7280; font-size: 12px; padding: 14px 0 4px; }}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="head">{header_photo}<span class="name">{_e(brand_name)}</span>{count_html}</div>
    {media_html}
    {caption_html}
  </div>
  <div class="foot">Shared from {_e(brand_name)}</div>
</div>
</body>
</html>"""
