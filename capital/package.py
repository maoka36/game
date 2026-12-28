"""Build the current game and pack only its offline HTML and font notice."""
from hashlib import sha256
from pathlib import Path
from subprocess import run
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
build = root / "dist" / "capital"
run(["node","capital/build.mjs"], check=True, cwd=root)
output = build.parent / "forge-v01.zip"
files = {name: (build / name).read_bytes() for name in ["index.html","FusionPixel-OFL.txt"]}
if files["FusionPixel-OFL.txt"] not in files["index.html"]:
    raise RuntimeError("Missing embedded font license")
with ZipFile(output, "w") as archive:
    for name, data in files.items():
        entry = ZipInfo(name, (2026,1,1,0,0,0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(output) as archive:
    assert not archive.testzip() and set(archive.namelist()) == set(files)
    for name, data in files.items():
        assert archive.read(name) == data
for path in [build/"index.html",output]:
    print(sha256(path.read_bytes()).hexdigest(), path.name, path.stat().st_size)
