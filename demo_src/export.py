"""Build the offline demo snapshot from saved artifacts. Never runs training."""
import os
import sys
from pathlib import Path
import gc
import json
import re
import struct

if sys.platform == "win32":
    dll = Path(sys.prefix) / "Library" / "bin"
    if dll.is_dir():
        os.environ["PATH"] = str(dll) + os.pathsep + os.environ["PATH"]
        _handle = os.add_dll_directory(str(dll))
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq
import pyarrow.compute as pc
import torch

ROOT = Path(__file__).resolve().parents[1]
RUN = os.environ.get("MERREC_RUN", "20261220T203425304460Z")
SRC = ROOT / "artifacts" / "merrec" / RUN
OUT = ROOT / "MerRec_Win11" / "data"


def read(name):
    return json.loads((SRC/name).read_text(encoding="utf-8"))


config = read("config.json")
vocab = read("vocab.json")
selection = read("selection.json")
n = len(vocab["products"])
assert n == config["max_groups"] == 12288 and config["window"] == 50
assert selection["alpha_gru"] == .95
tokenizer = re.compile(vocab["token_pattern"])


def export_params():
    state = torch.load(SRC/"gru_content.pt", weights_only=True, map_location="cpu")
    assert not torch.any(state.pop("user_emb.weight")[0])  # guest is a zero vector
    ids = torch.from_numpy(np.load(SRC/"candidates.npy")).long()
    words = ids[:, 2:]
    text = state["title_emb.weight"][words].sum(1)/(words != 0).sum(-1, keepdim=True).clamp_min(1)
    state["candidate"] = torch.cat([state["brand_emb.weight"][ids[:,0]],
                                    state["sub_emb.weight"][ids[:,1]], text], -1)
    with (OUT/"network.bin").open("wb") as f:
        for key in sorted(state):
            a = state[key].numpy().astype("<f4", order="C", copy=False)
            f.write(struct.pack("<II", len(key), a.size))
            f.write(key.encode())
            a.tofile(f)
    matrix = np.load(SRC/"ridge.npy", mmap_mode="r")
    assert matrix.shape == (n+len(vocab["categories"])+len(vocab["events"])+6, n)
    # Change from Fortran to C layout so each requested row needs only one small read.
    with (OUT/"ridge.bin").open("wb") as f:
        for start in range(0, len(matrix), 512):
            np.ascontiguousarray(matrix[start:start+512], dtype="<f4").tofile(f)
    (OUT/"model.json").write_text(json.dumps(dict(
        run=RUN, window=config["window"], alpha=selection["alpha_gru"], decay=config["decay"],
        groups=n, categories=len(vocab["categories"]), weights=list(config["event_weights"].values()),
        events=vocab["events"], keys=vocab["products"]),separators=(",",":")),encoding="utf-8")
    print("Exported inference weights", flush=True)


def get_catalog():
    # No user or session identifiers in the demo.
    cols = ["stime","item_id","name","brand_name","brand_id","product_id","c0_name","c1_name",
            "c2_name","c2_id","price","event_id","item_condition_name"]
    table = pa.concat_tables([pq.read_table(ROOT/"data"/"merrec"/file, columns=cols)
                              for file in config["shards"]])
    title = table["name"].combine_chunks()
    df = table.drop(["name"]).to_pandas(categories=["product_id","brand_name","c0_name","c1_name",
                                                   "c2_name","item_condition_name","event_id"])
    del table
    sold = df.item_id[df.event_id == "buy_comp"].unique()
    df["g"] = pd.Index(vocab["products"]).get_indexer(df.product_id).astype(np.int32)
    keep = (df.g >= 0) & ~df.item_id.isin(sold) & df.price.gt(0) & df.price.notna()
    df = df.loc[keep].sort_values("stime", ascending=False, kind="stable").drop_duplicates("item_id")
    print("Eligible listings",len(df),"known sold IDs excluded",len(sold),flush=True)
    assert not df.item_id.isin(sold).any()
    # Sample more listings for popular groups. Keep the same catalog across builds.
    df = df.loc[df.groupby("g").cumcount() < np.select([df.g < 400, df.g < 2500], [400, 90], default=32)].copy()
    df["name"] = pc.take(title, pa.array(df.index)).to_pylist()
    del title
    gc.collect()
    return df


def clean(x):
    if pd.isna(x):
        return ""
    return " ".join(str(x).split())


def export_catalog():
    df = get_catalog()
    df["name"] = df.name.map(clean)
    # Avoid contact details, reserved listings, spam, and explicit titles on a projector.
    banned = re.compile(r"@|https?:|www\.|\b(?:contact|custom order|reserved?|on hold|sold|private|"
                        r"do not buy|dn[b]|porn|nude|naked|sexy|sex|nsfw|xxx|lingerie|panties|thong|"
                        r"erotic|vape|cigarettes?|marijuana|guns?|rifle|pistol|ammo|f\W?uck|shit|bitch)\b|"
                        r"(?:\d[.\- ()]*){9}", re.I)
    df = df.loc[df.name.str.len().between(4,74) & ~df.name.str.contains(banned) &
                df.name.str.contains("[a-zA-Z]")].copy()
    df["score"] = (df.name.str.len().between(12,45).astype(int)*3 +
                   df.name.str.match(r"^[a-zA-Z0-9]").astype(int) +
                   (~df.name.str.isupper()).astype(int) +
                   (~df.name.str.contains(r"[\!\$\*\|#]")).astype(int))
    df = df.sort_values(["score","stime"], ascending=False, kind="stable")
    df = df.drop_duplicates(["g","name"])
    # Balanced compact catalog with extra variety for frequently recommended groups.
    df = df.loc[df.groupby("g").cumcount() < np.select([df.g < 400,df.g < 2500],[50,13],default=6)]
    df = df.sort_values(["g","score","stime"],ascending=[True,False,False],kind="stable")
    brand_ids = {int(b):i+2 for i,b in enumerate(vocab["brands"])}
    sub_ids = {int(b):i+2 for i,b in enumerate(vocab["subcategories"])}
    cats = {tuple(k):i+2 for i,k in enumerate(vocab["categories"])}
    with (OUT/"items.jsonl").open("w",encoding="utf-8",newline="\n") as f:
        for x in df.itertuples(index=False):
            cat,sub,detail = map(clean,(x.c0_name,x.c1_name,x.c2_name))
            c = cats.get((cat or None,sub or None),1)
            brand = brand_ids.get(x.brand_id,1)
            subcat = sub_ids.get(x.c2_id,1)
            tokens = tokenizer.findall(x.name.casefold())[:config["title_len"]]
            ids = [vocab["words"].get(t,1) for t in tokens] or [1]
            obj = dict(id=x.item_id,g=x.g,c=c,meta=[brand,subcat]+ids,title=x.name,price=x.price,
                       brand=clean(x.brand_name),cat=cat,sub=sub,detail=detail,condition=clean(x.item_condition_name))
            f.write(json.dumps(obj, ensure_ascii=False, separators=(",",":"))+"\n")
    print("Catalog",len(df),"listings in",df.g.nunique(),"groups",flush=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    if "--catalog-only" not in sys.argv:
        export_params()
    if "--weights-only" not in sys.argv:
        export_catalog()
