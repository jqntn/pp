import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image, ImageOps

SOURCE = Path.home() / "Pictures/PHOTO/LUMIX/EDITED"
DESCRIPTIONS = Path(__file__).with_name("descriptions.json")
PROJECT = "jqntn-photos"
PRIVATE_PATHS = [f"Users{slash}{Path.home().name}".encode() for slash in "\\/"]


def published_names():
    try:
        with urlopen(Request(f"https://{PROJECT}.pages.dev/photos.json", headers={"User-Agent": "photos"})) as response:
            return {photo["name"] for photo in json.load(response)}
    except HTTPError as error:
        if error.code != 404:
            raise
        return set()


def has_private_path(file):
    content = file.read_bytes()
    return any(path in content for path in PRIVATE_PATHS)


def prepare(file, stage):
    os.link(file, stage / "full" / f"{file.stem}.jpg")
    with Image.open(file) as image:
        taken = image.getexif().get_ifd(0x8769).get(0x9003)
        upright = ImageOps.exif_transpose(image)
        thumbnail = upright.convert("RGB")
        thumbnail.thumbnail((640, 640), Image.Resampling.LANCZOS)
        thumbnail.save(stage / "thumb" / f"{file.stem}.webp", quality=80, icc_profile=image.info.get("icc_profile"))
    date = re.sub(r"\D", "", taken or str(datetime.fromtimestamp(file.stat().st_mtime)))[:14]
    return date, file.name, {"name": file.stem, "width": upright.width, "height": upright.height}


def main():
    files = sorted(SOURCE.glob("*.jpg"))
    if not files:
        sys.exit(f"No photos in {SOURCE}")
    with ThreadPoolExecutor(4) as pool:
        leaks = [file.name for file, found in zip(files, pool.map(has_private_path, files)) if found]
    if leaks:
        sys.exit(f"Stopped, nothing uploaded. These photos contain a folder path with your Windows username: {', '.join(leaks)}")

    names, published = {file.stem for file in files}, published_names()
    descriptions = json.loads(DESCRIPTIONS.read_text("utf-8"))
    for label, items in (
        ("Added", names - published),
        ("Removed", published - names),
        ("No description", names - descriptions.keys()),
        ("Ignored, not .jpg", {file.name for file in SOURCE.iterdir()} - {file.name for file in files}),
    ):
        print(f"{label}: {len(items)}", *sorted(items)[:20])
    if input(f"Publish {len(files)} photos? y/n ") != "y":
        sys.exit("Nothing uploaded")

    with tempfile.TemporaryDirectory() as folder:
        stage = Path(folder) / "stage"
        for name in ("full", "thumb"):
            (stage / name).mkdir(parents=True)
        with ThreadPoolExecutor(4) as pool:
            prepared = sorted(pool.map(lambda file: prepare(file, stage), files), key=lambda item: item[:2], reverse=True)
        photos = [{**photo, "alt": descriptions.get(photo["name"], "Photo")} for _, _, photo in prepared]
        (stage / "photos.json").write_text(json.dumps(photos, ensure_ascii=False), "utf-8")
        subprocess.run([shutil.which("npx"), "--yes", "wrangler@4", "pages", "deploy", stage, "--project-name", PROJECT, "--branch", "main"], cwd=folder, check=True)


main()
