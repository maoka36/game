"""Pack one self-contained campaign, verifying the final ZIP before publishing it."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import re
from subprocess import run
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "dist"
LIMIT = 50_000_000
NOTICES = {
    "脚步与战斗录音.md": "capital/forge/actions/SOURCES.md",
    "环境与原创配乐.md": "capital/forge/valley/SOURCES.md",
    "音效来源.md": "docs/collab/gemini/audio/SOURCES.md",
    "MaShanZheng-OFL.txt": "capital/next-blade/art/MaShanZheng-OFL.txt",
    "FusionPixel-OFL.txt": "capital/pixel/art/FusionPixel-OFL.txt",
}
START = """炉印与远征 · 七号铺
解压后用浏览器打开 index.html。画面、字体、配乐和音效可离线使用。
建议在同一浏览器、同一地址继续。隐私模式或文件预览器可能无法保留进度。

按住地面拖动或用方向键走路。靠近人、铺门或铁砧时，点下方金色按钮。
点任务签看路线，点「收」隐藏路标。手记可以改跟街坊走，也能切回主线。
第一章后，回铺挑下一张委托，或从北门出发。想自己配料，直接去铁砧。
"""


def pack(private=False):
    build = 'next-play-voice' if private else 'next-play'
    html = (DIST / build / 'index.html').read_bytes()
    key = b'forge_voice_trial_v3' if private else b'forge_next_play_v1'
    if key not in html or b'SIL OPEN FONT LICENSE' not in html.upper():
        raise ValueError('Wrong campaign or missing font notice')
    if re.search(rb'<(?:script|img|link)\b[^>]*(?:src|href)=["\']https?://', html):
        raise ValueError('External dependency in offline campaign')
    if any(s in html for s in (b'BREEZE_API_KEY', b'/workspace/forge-v01/', b'breezeblue.ai/zh/app', b'__hearthSlot')):
        raise ValueError('Unexpected private or review data')
    if not private and b'forge_voice_trial_v3' in html:
        raise ValueError('Unexpected audition save key')
    note = '内部试配，请勿转发。\n' if private else '本包不含角色试配。\n'
    files = {'index.html': html, '开始试玩.txt': (note + START).encode()}
    for name, src in NOTICES.items():
        files['制作资料/' + name] = (ROOT / src).read_bytes()
    target = DIST / (build + '.zip')
    # Count ZIP headers, filenames and notices too. Never overwrite a good
    # archive with an incomplete, oversized or unverified one.
    with NamedTemporaryFile(dir=DIST, suffix='.zip', delete=False) as tmp:
        path = Path(tmp.name)
    try:
        with ZipFile(path, 'w') as z:
            for name, raw in files.items():
                entry = ZipInfo('七号铺/' + name, (2026, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                z.writestr(entry, raw, compress_type=ZIP_DEFLATED, compresslevel=9)
        size = path.stat().st_size
        if size >= LIMIT:
            raise ValueError(f'{size:,} bytes, must be strictly below {LIMIT:,}')
        with ZipFile(path) as z:
            if len(z.infolist()) != len(files) or any(z.read('七号铺/' + k) != v for k, v in files.items()):
                raise ValueError('Corrupt or unexpected contents')
        path.replace(target)
        print(f'{target.name}  {size:,} bytes  {size/LIMIT:.1%} of 50 MB  SHA256 {sha256(target.read_bytes()).hexdigest()}')
    finally:
        path.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--voice', type=Path, help='private cast.json and mix/ folder, internal use only')
    args = parser.parse_args()
    if args.voice:
        run(['node', 'capital/next-blade/build-voice.mjs', args.voice.resolve()], check=True, cwd=ROOT)
    else:
        run(['node', 'capital/next-blade/build.mjs', '--play'], check=True, cwd=ROOT)
    pack(private=bool(args.voice))
