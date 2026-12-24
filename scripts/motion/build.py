"""Run with Blender 4.3, for example blender -b -P scripts/motion/build.py -- open close."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import rig
from gestures import build, student_intro
from poses import door, meal, attention, conversation, introduction

catalog = json.loads((HERE/'catalog.json').read_text())
actions = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if not set(actions) <= catalog.keys():
    raise ValueError('Unknown action. See catalog.json')
output = rig.repo/'artifacts/motion'
output.mkdir(parents=True,exist_ok=True)
builders = {
    'i-am-a-student': student_intro,
    **dict.fromkeys(['me', 'you', 'teacher', 'student', 'want', 'like', 'walk', 'power', 'speech', 'work', 'right-hand', 'show', 'handover'], build),
    'pick-up': rig.apple_action, 'put-down': rig.apple_action,
    'open': door, 'close': door, 'eat': meal, 'drink': meal,
    'look': attention, 'listen': attention,
    'hello': conversation, 'goodbye': conversation, 'thanks': conversation,
}
for action in actions or catalog:
    print('BUILD',action,flush=True)
    rig.setup()
    builders.get(action,introduction)(action)
    rig.export(action,output)
