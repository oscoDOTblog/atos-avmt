"""Publish reviewed exports from the scratch build, keeping family studies in the gallery."""
import hashlib
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT/'art/motion'
DEST = ROOT/'public/assets/motion'
METRICS = ART/'measurements.json'
CLIPS = json.loads(Path(__file__).with_name('catalog.json').read_text())
REPORT = ROOT/'artifacts/motion-review'
ALIASES = {'pick-up':'take','put-down':'put','eat':'eating','drink':'drinking'}
FAMILY = {'family','father','mother','brother','sister','little-brother','little-sister'}


def adopt():
    records = json.loads(METRICS.read_text())
    for key,info in json.loads((REPORT/'report.json').read_text()).items():
        source = ROOT/'artifacts/motion'/f'{key}.glb'
        if key not in CLIPS or hashlib.sha256(source.read_bytes()).hexdigest()!=info['sha256']:
            raise ValueError(f'Review {key} again before adoption')
        shutil.copyfile(source,ART/source.name)
        shutil.copyfile(REPORT/f'{key}-4.png',ART/f'{key}.png')
        records[key]=info
    METRICS.write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
    DEST.mkdir(parents=True,exist_ok=True)
    manifest={}
    for key in CLIPS:
        if key in FAMILY:
            continue
        source=ART/f'{key}.glb'
        info=records[key]
        if hashlib.sha256(source.read_bytes()).hexdigest()!=info['sha256']:
            raise ValueError(key)
        shutil.copyfile(source,DEST/source.name)
        concept='market' if key=='handover' else 'vocab.'+ALIASES.get(key,key)
        manifest[concept]={'key':key,'azimuth':info['az']}
    (ROOT/'src/content/data/motion-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')


if __name__ == '__main__':
    adopt()
