from PIL import Image
import os

pairs = [
    ("docs/assets/hall.png", "docs/assets/hall-trim.png"),
    ("docs/assets/workflow-detail.png", "docs/assets/workflow-trim.png"),
]

for src, dst in pairs:
    im = Image.open(src).convert("RGB")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    from PIL import ImageChops
    diff = ImageChops.difference(im, bg)
    bbox = diff.getbbox()
    if bbox:
        # 留一点边距
        left = max(0, bbox[0] - 8)
        top = max(0, bbox[1] - 8)
        right = min(im.width, bbox[2] + 8)
        bottom = min(im.height, bbox[3] + 8)
        im2 = im.crop((left, top, right, bottom))
    else:
        im2 = im
    im2.save(dst)
    print(dst, im2.size, "aspect", round(im2.width / im2.height, 3))
