from collections import deque
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BUILD_DIR = ROOT / "build"
SOURCE_PATH = BUILD_DIR / "icon-source.png"
PNG_OUTPUT = BUILD_DIR / "icon.png"
ICO_OUTPUT = BUILD_DIR / "icon.ico"
APP_ICON_OUTPUT = ROOT / "src" / "assets" / "app-icon.png"

ICO_SIZES = [256, 128, 64, 48, 32, 24, 16]

def is_background(pixel: tuple[int, int, int, int]) -> bool:
    red, green, blue, alpha = pixel
    if alpha == 0:
        return False
    return min(red, green, blue) >= 224 and (max(red, green, blue) - min(red, green, blue)) <= 26

def remove_outer_white(image: Image.Image) -> Image.Image:
    width, height = image.size
    pixels = image.load()
    visited = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def push(x: int, y: int) -> None:
        index = y * width + x
        if not visited[index] and is_background(pixels[x, y]):
            visited[index] = 1
            queue.append((x, y))

    for x in range(width):
        push(x, 0)
        push(x, height - 1)
    for y in range(height):
        push(0, y)
        push(width - 1, y)

    while queue:
        x, y = queue.popleft()
        pixels[x, y] = (0, 0, 0, 0)
        if x > 0:
            push(x - 1, y)
        if x < width - 1:
            push(x + 1, y)
        if y > 0:
            push(x, y - 1)
        if y < height - 1:
            push(x, y + 1)

    return image

def center_square(image: Image.Image) -> Image.Image:
    bbox = image.getbbox()
    if bbox is None:
        raise SystemExit("Icon source is fully transparent.")
    left, top, right, bottom = bbox
    inset = max(2, round(min(right - left, bottom - top) * 0.008))
    cropped = image.crop((left + inset, top + inset, right - inset, bottom - inset))
    side = max(cropped.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(
        cropped,
        ((side - cropped.width) // 2, (side - cropped.height) // 2),
        cropped,
    )
    return canvas

def main() -> None:
    if not SOURCE_PATH.exists():
        raise SystemExit(f"Missing source image: {SOURCE_PATH}")

    image = Image.open(SOURCE_PATH).convert("RGBA")
    image = remove_outer_white(image)
    image = center_square(image)

    image.resize((512, 512), Image.Resampling.LANCZOS).save(PNG_OUTPUT, "PNG")
    image.resize((128, 128), Image.Resampling.LANCZOS).save(
        APP_ICON_OUTPUT, "PNG"
    )

    frames = [
        image.resize((size, size), Image.Resampling.LANCZOS) for size in ICO_SIZES
    ]
    frames[0].save(
        ICO_OUTPUT,
        format="ICO",
        sizes=[(size, size) for size in ICO_SIZES],
        append_images=frames[1:],
    )

    print(f"source: {SOURCE_PATH.name} {image.size[0]}x{image.size[1]}")
    print(f"png:    {PNG_OUTPUT.relative_to(ROOT)} ({PNG_OUTPUT.stat().st_size} bytes)")
    print(f"ico:    {ICO_OUTPUT.relative_to(ROOT)} ({ICO_OUTPUT.stat().st_size} bytes)")
    print(
        f"app:    {APP_ICON_OUTPUT.relative_to(ROOT)} "
        f"({APP_ICON_OUTPUT.stat().st_size} bytes)"
    )
    print("sizes:  " + ", ".join(f"{size}x{size}" for size in ICO_SIZES))

if __name__ == "__main__":
    sys.exit(main())
