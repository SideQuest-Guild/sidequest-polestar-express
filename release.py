"""Build the same Forever ZIP for CurseForge and the public guild download."""

import argparse
import json
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
GUIDE = "PolestarPack_SideQuestExpress"
TIMER = "SideQuestPace"
PROJECT_HEADERS = (
    b"## X-Curse-Project-ID: 1873667\n"
    b"## X-Source: https://github.com/SideQuest-Guild/sidequest-polestar-express\n"
    b"## X-Issues: https://github.com/SideQuest-Guild/sidequest-polestar-express/issues\n"
)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--polestar", type=Path, default=ROOT.parents[1] / "polestar", help="Polestar checkout with Forge built")
    parser.add_argument("--site", type=Path, help="Also stage the ZIP in the Astro project's public/downloads directory")
    args = parser.parse_args()
    version = json.loads((ROOT / "pack.json").read_text())["version"]
    timer = ROOT / TIMER / f"{TIMER}.toc"
    if f"## Version: {version}" not in timer.read_text().splitlines():
        parser.error("Set the same version in SideQuestPace.toc and pack.json before releasing.")

    forge = args.polestar / "rust/target/release/forge"
    subprocess.run([forge, "release", "pack", ROOT, "--root", args.polestar], check=True)
    dist = ROOT / "dist"
    bundle = dist / f"SideQuest-Express-{version}.zip"
    with ZipFile(dist / f"{GUIDE}-{version}.zip") as source, ZipFile(bundle, "w") as out:
        # Forge generates the guide TOC from scratch. Tag both folders as one CurseForge project here.
        for entry in source.infolist():
            data = source.read(entry)
            if entry.filename.endswith(".toc"):
                data = PROJECT_HEADERS + data
            out.writestr(entry, data)
        for file in (timer, timer.with_name("Pace.lua")):
            entry = ZipInfo(file.relative_to(ROOT).as_posix())
            entry.external_attr = 0o100644 << 16
            data = file.read_bytes()
            if file == timer:
                data = PROJECT_HEADERS + data
            out.writestr(entry, data, compress_type=ZIP_DEFLATED)
    print(bundle)
    if args.site:
        downloads = args.site / "public/downloads"
        downloads.mkdir(parents=True, exist_ok=True)
        print(shutil.copyfile(bundle, downloads / bundle.name))


if __name__ == "__main__":
    main()
