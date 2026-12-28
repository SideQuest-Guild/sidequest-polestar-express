"""Build the same Forever ZIP for CurseForge and the public guild download."""

import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
GUIDE = "PolestarPack_SideQuestExpress"
TIMER = "SideQuestPace"
COMPILED = ROOT / "compiled" / "express.zip"
INPUTS = ("pack.json", "guides/express.guide", "guides/dungeons.guide")
PROJECT_HEADERS = (
    b"## X-Curse-Project-ID: 1873667\n"
    b"## X-Source: https://github.com/SideQuest-Guild/sidequest-polestar-express\n"
    b"## X-Issues: https://github.com/SideQuest-Guild/sidequest-polestar-express/issues\n"
)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--polestar", type=Path, default=ROOT.parents[1] / "polestar", help="Polestar checkout with Forge built")
    parser.add_argument("--site", type=Path, help="Also stage the ZIP in the Astro project's public/downloads directory")
    parser.add_argument("--from-compiled", action="store_true", help="Use the checked-in Forge output after verifying its inputs")
    args = parser.parse_args()
    version = json.loads((ROOT / "pack.json").read_text())["version"]
    timer = ROOT / TIMER / f"{TIMER}.toc"
    if f"## Version: {version}" not in timer.read_text().splitlines():
        parser.error("Set the same version in SideQuestPace.toc and pack.json before releasing.")

    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    # Forge uses the local game's QuestieDB. CI needs only the compiled addon, not that database.
    fingerprint = b"".join(hashlib.sha256((ROOT / rel).read_bytes()).digest() for rel in INPUTS).hex().encode()
    if not args.from_compiled:
        forge = args.polestar / "rust/target/release/forge"
        subprocess.run([forge, "release", "pack", ROOT, "--root", args.polestar], check=True)
        COMPILED.parent.mkdir(exist_ok=True)
        raw = dist / f"{GUIDE}-{version}.zip"
        with ZipFile(raw, "a") as generated:
            generated.comment = fingerprint
        raw.replace(COMPILED)

    bundle = dist / f"SideQuest-Express-{version}.zip"
    with ZipFile(COMPILED) as source:
        if source.comment != fingerprint:
            parser.error("Stale Forge output. Run python3 release.py and commit compiled/express.zip.")
        package(source, bundle, timer)
    print(bundle)
    if args.site:
        downloads = args.site / "public/downloads"
        downloads.mkdir(parents=True, exist_ok=True)
        print(shutil.copyfile(bundle, downloads / bundle.name))


def package(source: ZipFile, bundle: Path, timer: Path) -> None:
    with ZipFile(bundle, "w") as out:
        # Forge generates the guide TOC from scratch. Tag both folders as one CurseForge project here.
        for entry in source.infolist():
            data = source.read(entry)
            if entry.filename == f"{GUIDE}/{GUIDE}.toc":
                data = PROJECT_HEADERS + data.rstrip() + b"\nShopping.lua\n"
            out.writestr(entry, data)
        entry = ZipInfo(f"{GUIDE}/Shopping.lua")
        entry.external_attr = 0o100644 << 16
        out.writestr(entry, (ROOT / "Shopping.lua").read_bytes(), compress_type=ZIP_DEFLATED)
        # Ship the editable routes alongside the compiled guides.
        for rel in ("LICENSE", *INPUTS, "release.py"):
            entry = ZipInfo(f"{GUIDE}/Source/{rel}")
            entry.external_attr = 0o100644 << 16
            out.writestr(entry, (ROOT / rel).read_bytes(), compress_type=ZIP_DEFLATED)
        for file in (timer, timer.with_name("Pace.lua")):
            entry = ZipInfo(file.relative_to(ROOT).as_posix())
            entry.external_attr = 0o100644 << 16
            data = file.read_bytes()
            if file == timer:
                data = PROJECT_HEADERS + data
            out.writestr(entry, data, compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    main()
