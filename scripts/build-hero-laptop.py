#!/usr/bin/env python3
"""Draw the hero laptop image: a dark laptop with a real screenshot on screen.

The old image had a mock-up of the platform drawn inside it, in Arabic. This
puts a real screenshot of the current site in its place, at the same canvas
size the page expects (1302x660), so the layout does not move.

    python3 scripts/build-hero-laptop.py shot.png public/art/laptop.png
"""

import sys

from PIL import Image, ImageDraw, ImageFilter

WIDTH, HEIGHT = 1302, 660

# The screen: a thin bezel around a 16:9 panel, with the deck below it.
FRAME = (140, 18, 1162, 606)
BEZEL = 13
DECK = (92, 604, 1210, 648)


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return mask


def cover(image, size):
    """Fill `size` with the image, cropping the overflow instead of squashing."""
    target_w, target_h = size
    scale = max(target_w / image.width, target_h / image.height)
    resized = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.LANCZOS)
    left = (resized.width - target_w) // 2
    top = (resized.height - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def vertical_gradient(size, top, bottom):
    width, height = size
    strip = Image.new("RGB", (1, height))
    for y in range(height):
        ratio = y / max(1, height - 1)
        strip.putpixel(
            (0, y),
            tuple(round(top[i] + (bottom[i] - top[i]) * ratio) for i in range(3)),
        )
    return strip.resize((width, height), Image.BILINEAR)


def main():
    source, target = sys.argv[1], sys.argv[2]
    shot = Image.open(source).convert("RGB")

    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))

    # A soft glow behind the machine, so it does not sit flat on the page.
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([90, 60, 1215, 660], fill=(90, 120, 210, 46))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(70)))

    # Shadow under the deck.
    shadow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([DECK[0] - 10, DECK[1], DECK[2] + 10, DECK[3] + 34], radius=26, fill=(0, 0, 0, 150))
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(26)))

    # The lid: a dark slab with a light rim, the way the old render read.
    lid = Image.new("RGBA", (FRAME[2] - FRAME[0], FRAME[3] - FRAME[1]), (0, 0, 0, 0))
    lid_body = vertical_gradient(lid.size, (38, 45, 57), (14, 18, 25)).convert("RGBA")
    lid_mask = rounded_mask(lid.size, 18)
    lid.paste(lid_body, (0, 0), lid_mask)
    rim = ImageDraw.Draw(lid)
    rim.rounded_rectangle([0, 0, lid.size[0] - 1, lid.size[1] - 1], radius=18, outline=(122, 138, 165, 190), width=1)
    canvas.alpha_composite(lid, (FRAME[0], FRAME[1]))

    # The panel itself: the screenshot, cropped to fill, with a hairline edge.
    panel_box = (
        FRAME[0] + BEZEL,
        FRAME[1] + BEZEL,
        FRAME[2] - BEZEL,
        FRAME[3] - BEZEL,
    )
    panel_size = (panel_box[2] - panel_box[0], panel_box[3] - panel_box[1])
    panel = cover(shot, panel_size).convert("RGBA")
    panel_mask = rounded_mask(panel_size, 6)
    canvas.paste(panel, (panel_box[0], panel_box[1]), panel_mask)

    # Glass: a faint diagonal sheen and a darker inner edge.
    sheen = Image.new("RGBA", panel_size, (0, 0, 0, 0))
    sheen_draw = ImageDraw.Draw(sheen)
    for step in range(panel_size[1]):
        alpha = max(0, 26 - step // 14)
        sheen_draw.line([(0, step), (panel_size[0], step)], fill=(255, 255, 255, alpha))
    sheen = Image.new("RGBA", panel_size, (0, 0, 0, 0))
    sheen_draw = ImageDraw.Draw(sheen)
    sheen_draw.polygon(
        [(0, 0), (panel_size[0] * 0.55, 0), (0, panel_size[1] * 0.75)],
        fill=(255, 255, 255, 12),
    )
    canvas.alpha_composite(sheen, (panel_box[0], panel_box[1]))
    edge = ImageDraw.Draw(canvas)
    edge.rounded_rectangle(
        [panel_box[0], panel_box[1], panel_box[2] - 1, panel_box[3] - 1],
        radius=6,
        outline=(0, 0, 0, 150),
        width=1,
    )

    # The deck: a lid-shaped slab with the notch a laptop has at its front lip.
    deck = Image.new("RGBA", (DECK[2] - DECK[0], DECK[3] - DECK[1]), (0, 0, 0, 0))
    deck_body = vertical_gradient(deck.size, (52, 61, 76), (18, 22, 30)).convert("RGBA")
    deck.paste(deck_body, (0, 0), rounded_mask(deck.size, 12))
    deck_draw = ImageDraw.Draw(deck)
    deck_draw.rounded_rectangle([0, 0, deck.size[0] - 1, deck.size[1] - 1], radius=12, outline=(120, 136, 162, 150), width=1)
    # The front lip: a shallow notch, dark, the width a hinge actually is.
    notch_w = 120
    deck_draw.rounded_rectangle(
        [deck.size[0] // 2 - notch_w // 2, 0, deck.size[0] // 2 + notch_w // 2, 4],
        radius=2,
        fill=(12, 15, 21, 210),
    )
    canvas.alpha_composite(deck, (DECK[0], DECK[1]))

    canvas.save(target)
    print(f"wrote {target} {canvas.size}")


if __name__ == "__main__":
    main()
