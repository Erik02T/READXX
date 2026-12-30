"""Generate the TSK-007 OCR homologation fixture set.

These are original synthetic fixtures. They define the test matrix but do not
replace authorized real manga crops required for final OCR approval.
"""

from __future__ import annotations

import json
import random
import csv
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FIXTURES = ROOT / "fixtures"
FONT_PATH = FIXTURES / "NotoSansJP-Regular.otf"

SAMPLES = {
    "clean-horizontal": [
        ("これはテストです", "jp-h-clean-01.png"),
        ("朝日は東から昇ります", "jp-h-clean-02.png"),
        ("今日は学校へ行きます", "jp-h-clean-03.png"),
        ("彼は本を読みました", "jp-h-clean-04.png"),
        ("電車が駅に到着しました", "jp-h-clean-05.png"),
        ("明日は晴れるでしょう", "jp-h-clean-06.png"),
    ],
    "clean-vertical": [
        ("こんにちは世界", "jp-v-clean-01.png"),
        ("物語は続く", "jp-v-clean-02.png"),
        ("静かに扉を閉めた", "jp-v-clean-03.png"),
        ("もう一度会いたい", "jp-v-clean-04.png"),
        ("夜明けまで走る", "jp-v-clean-05.png"),
        ("ここから始まる", "jp-v-clean-06.png"),
    ],
    "kanji-dense": [
        ("漫画の翻訳", "jp-kd-01.png"),
        ("物語の始まり", "jp-kd-02.png"),
        ("異世界転生", "jp-kd-03.png"),
        ("黒猫探偵事件簿", "jp-kd-04.png"),
        ("最後の魔法使い", "jp-kd-05.png"),
        ("未来都市英雄伝", "jp-kd-06.png"),
    ],
    "low-quality": [
        ("少し暗い部屋です", "jp-lq-01.png"),
        ("彼女は急いで逃げた", "jp-lq-02.png"),
        ("待ってください", "jp-lq-03.png"),
        ("約束を忘れないで", "jp-lq-04.png"),
        ("音が聞こえますか", "jp-lq-05.png"),
        ("次の角を右へ曲がる", "jp-lq-06.png"),
    ],
}


def load_font(size: int) -> ImageFont.FreeTypeFont:
    if not FONT_PATH.exists():
        raise SystemExit(f"Missing font: {FONT_PATH}")
    return ImageFont.truetype(str(FONT_PATH), size=size)


def render_horizontal(text: str, font: ImageFont.FreeTypeFont) -> Image.Image:
    padding = 40
    # Measure
    tmp = Image.new("RGB", (1, 1), "white")
    draw = ImageDraw.Draw(tmp)
    bbox = draw.textbbox((0, 0), text, font=font)
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    img = Image.new("RGB", (w + padding * 2, h + padding * 2), "white")
    draw = ImageDraw.Draw(img)
    draw.text((padding - bbox[0], padding - bbox[1]), text, fill="black", font=font)
    return img


def render_vertical(text: str, font: ImageFont.FreeTypeFont) -> Image.Image:
    """Draw characters top-to-bottom in a single column (manga-style)."""
    padding = 40
    gap = 8
    # Measure one glyph for column width
    tmp = Image.new("RGB", (1, 1), "white")
    draw = ImageDraw.Draw(tmp)
    max_w = 0
    heights: list[int] = []
    for ch in text:
        bbox = draw.textbbox((0, 0), ch, font=font)
        max_w = max(max_w, bbox[2] - bbox[0])
        heights.append(bbox[3] - bbox[1])
    total_h = sum(heights) + gap * (len(text) - 1)
    img = Image.new("RGB", (max_w + padding * 2, total_h + padding * 2), "white")
    draw = ImageDraw.Draw(img)
    y = padding
    for ch, h in zip(text, heights):
        bbox = draw.textbbox((0, 0), ch, font=font)
        x = padding + (max_w - (bbox[2] - bbox[0])) // 2 - bbox[0]
        draw.text((x, y - bbox[1]), ch, fill="black", font=font)
        y += h + gap
    return img


def main() -> None:
    FIXTURES.mkdir(parents=True, exist_ok=True)
    font = load_font(64)
    manifest = []
    rng = random.Random(20261230)

    for category, samples in SAMPLES.items():
        for index, (text, filename) in enumerate(samples, start=1):
            if category == "clean-vertical":
                img = render_vertical(text, font)
                orientation = "vertical"
                reading = "vertical TTB, columns RTL"
            elif category == "kanji-dense":
                img = render_vertical(text, font) if index % 2 == 0 else render_horizontal(text, font)
                orientation = "vertical" if index % 2 == 0 else "horizontal"
                reading = "vertical TTB, columns RTL" if orientation == "vertical" else "horizontal LTR"
            else:
                img = render_horizontal(text, font)
                orientation = "horizontal"
                reading = "horizontal LTR"

            if category == "low-quality":
                pixels = img.load()
                for y in range(img.height):
                    for x in range(img.width):
                        r, g, b = pixels[x, y]
                        noise = rng.randint(-24, 24)
                        gray = max(0, min(255, int((r + g + b) / 3) + noise))
                        pixels[x, y] = (gray, gray, gray)

            out = FIXTURES / filename
            img.save(out, "PNG", dpi=(300, 300))
            entry = {
                "id": f"{category}-{index:02d}",
                "file": filename,
                "category": category,
                "orientation": orientation,
                "reference": text,
                "reading": reading,
                "source_type": "synthetic-original",
                "license_status": "project-owned",
                "approval_status": "fixture-definition-only",
                "width": img.width,
                "height": img.height,
            }
            manifest.append(entry)
            print(f"wrote {out.name} ({img.width}x{img.height})")

    (FIXTURES / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    with (FIXTURES / "homologation.csv").open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=[
            "id", "file", "category", "orientation", "reference", "reading",
            "source_type", "license_status", "approval_status", "width", "height",
        ])
        writer.writeheader()
        writer.writerows(manifest)

    print(f"manifest: {len(manifest)} fixtures")


if __name__ == "__main__":
    main()
