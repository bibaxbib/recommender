"""Pack only the release files. Neither source data nor Python are needed on the laptop."""
from pathlib import Path
import hashlib
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
demo = root/"MerRec_Win11"
go = Path(subprocess.check_output(["go","env","GOROOT"], text=True).strip())
(demo/"GO_LICENSE.txt").write_bytes((go/"LICENSE").read_bytes())
paths = ["MerRec.exe","START_HERE.txt","GO_LICENSE.txt","data/model.json",
         "data/network.bin","data/items.jsonl","data/ridge.bin"]
archive = root/"MerRec_Win11.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=2) as zf:
    for file in paths:
        p = demo/file
        print("Packing", file, p.stat().st_size,flush=True)
        zf.write(p, (Path(demo.name)/file).as_posix())
with zipfile.ZipFile(archive) as zf:
    bad = zf.testzip()
    if bad:
        raise ValueError(bad)
with archive.open("rb") as stream:
    print(archive.name,archive.stat().st_size,hashlib.file_digest(stream,"sha256").hexdigest())
