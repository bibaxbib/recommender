"""Compare the packaged CPU predictor with the original notebook on guest histories."""
import os
import sys
import json
import math
import time
import subprocess
import urllib.request
from pathlib import Path

if sys.platform == "win32":
    dll = Path(sys.prefix) / "Library" / "bin"
    if dll.is_dir():
        os.environ["PATH"] = str(dll) + os.pathsep + os.environ["PATH"]
        _handle = os.add_dll_directory(str(dll))
import numpy as np
import torch
from torch import nn
from scipy import sparse

root = Path(__file__).resolve().parents[1]
demo = root/"MerRec_Win11"
data = demo/"data"
model = json.loads((data/"model.json").read_text(encoding="utf8"))
src = root/"artifacts"/"merrec"/model["run"]
config, vocab = [json.loads((src/name).read_text(encoding="utf-8")) for name in ("config.json","vocab.json")]
cells = {c["id"]: "".join(c["source"]) for c in json.loads(
    (root/"MerRec_Training.ipynb").read_text(encoding="utf-8"))["cells"]}
V = len(vocab["products"])
categories, event_ids = vocab["categories"], vocab["events"]
brand_vocab, sub_vocab, word_vocab = vocab["brands"], vocab["subcategories"], vocab["words"]
DECAY = config["decay"]
event_weight_lut = np.array([0.,1.,*config["event_weights"].values()],dtype=np.float32)
BRAND_DIM, SUBCAT_DIM, TITLE_DIM, NUM_USER_BUCKETS = 16,16,32,100000
candidate_bank = np.load(src/"candidates.npy")
feature_bank = np.zeros((51,12),dtype=np.int32)
torch.set_num_threads(2)
exec(compile(cells["gru"], "gru","exec"))
exec(compile(cells["feature-gru"],"feature-gru","exec"))
exec(compile(cells["ridge"].split("def fit_ridge")[0],"profiles","exec"))
exec(compile(cells["select-weight"].split("W_t =")[0],"blend","exec"))
net=FeatureGRU()
net.load_state_dict(torch.load(src/"gru_content.pt",map_location="cpu",weights_only=True))
net.eval()
att=[]
net.attn.register_forward_hook(lambda layer,inputs,out: att.append(out.detach()))
ridge=np.load(src/"ridge.npy",mmap_mode="r")
alpha=json.loads((src/"selection.json").read_text())["alpha_gru"]
with (data/"items.jsonl").open(encoding="utf8") as f:
    items={item["id"]:item for item in map(json.loads,f)}

@torch.inference_mode()
def reference(seq):
    feature_bank.fill(0)
    x=np.zeros((1,50,4),dtype=np.int32)
    for j,s in enumerate(seq):
        p=items[s["id"]]
        feature_bank[j+1,:len(p["meta"])]=p["meta"]
        x[0,j]=[p["g"]+2,p["c"],s["event"]+2,j+1]
    rich=net(torch.from_numpy(x),torch.tensor([len(seq)]),torch.tensor([0]))
    a=profiles(x[:,:,:3])
    lin=torch.from_numpy(a[:,a.indices].toarray() @ ridge[a.indices,:])
    scores=blend(normalize(lin),normalize(rich),alpha)
    return scores.topk(10).indices[0].tolist(),att.pop()[0,:len(seq),0].softmax(0).numpy()

def run(url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def api(route,payload=None):
        data=None if payload is None else json.dumps(payload).encode()
        with opener.open(url+"/api/"+route,data,timeout=10) as r:
            return json.load(r)
    info=api("setup")
    assert info["count"]==len(items)
    print("Catalog",len(items),flush=True)
    assert len(api("catalog?q=nike&cat=Men&min=30&max=100")["items"])>0
    assert api("catalog?q=abcdef000099990000")["count"]==0
    rng=np.random.default_rng(42)
    random_seq=[dict(id=int(i),event=j%6) for j,i in enumerate(rng.choice(list(items),50,replace=False))]
    scenarios=[(p["icon"],p["steps"]) for p in info["presets"]]
    cases=scenarios + [("one",random_seq[:1]),("all events",random_seq[:6]),("limit",random_seq),
                       ("duplicates",[random_seq[3]]*8),("change",scenarios[0][1]+scenarios[1][1])]
    cold=api("recommend",[])
    print("Empty", [p["title"] for p in cold["items"]])
    assert cold["top"]==list(range(10)) and len(cold["items"])==10
    assert api("recommend?balance=1",[])["items"]==cold["items"]
    mixed=next(seq for label,seq in scenarios if label=="mix")
    cases.extend([("one topic",mixed[-2:]), ("same item", [mixed[0]]*3+mixed[-2:])])
    for label,seq in cases:
        response=api("recommend",seq)
        ids={p["id"] for p in response["items"]}
        assert len(ids)==10 and not ids.intersection(s["id"] for s in seq)
        assert len({p["g"] for p in response["items"]})==10
        top,attn=reference(seq)
        err=max(abs(attn-np.asarray(response["attention"])))
        print(label,round(response["ms"],1),"ms", "ranks",top==response["top"],"attention error",round(err,8),
              [p["title"] for p in response["items"][:6]],flush=True)
        assert err<1e-5 and top==response["top"],(top,response["top"])
        paired=api("recommend?balance=1",seq)
        assert paired["top"]==top and paired["attention"]==response["attention"]
        assert paired["original"]==response["items"]==api("recommend",seq)["items"]
        after=paired["items"]
        assert after[:3]==response["items"][:3]
        assert len(after)==len({p["g"] for p in after})==10
        assert len({p["title"].strip().lower() for p in after})==10
        assert not {p["id"] for p in after}.intersection(s["id"] for s in seq)
        if label=="mix":
            count=lambda rows:sum(p["sub"]=="Computer Components & Parts" for p in rows)
            assert count(paired["original"])==10 and count(after)==5
            assert all("hello kitty" in p["title"].lower() for p in after[5:])
        if label in ("one topic","same item"):
            assert after==paired["original"]
        if label=="same item":
            assert paired["reason"]=="weak"
        print("Balance",label,paired["reason"],paired["ms"],"ms")
    print("PASS",len(cases),"guest histories, plus popularity and catalog checks")

if __name__=="__main__":
    proc=subprocess.Popen([str(demo/"MerRec.exe"),"--serve"],stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
    try:
        url=proc.stdout.readline().decode("utf8").strip()
        if not url.startswith("http://127.0.0.1:"):
            raise RuntimeError(url)
        run(url)
    finally:
        proc.terminate()
        proc.wait()
