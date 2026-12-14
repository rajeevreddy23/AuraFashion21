"""Build the realistic studio body meshes (female, male) used by tools/human/render.ts.

Source: the MakeHuman base mesh, macro targets and default rig (CC0 1.0, https://github.com/makehumancommunity/makehuman,
makehuman/data). Their CC0 release covers the base mesh, targets and rig weights; see tools/human/LICENSE-ASSETS.md.

    python3 tools/human/build_body.py <makehuman/data dir>

Writes tools/human/female.json and tools/human/male.json: posed, triangulated meshes in metres (y up, face toward +z)
with per-vertex region weights the renderer uses for shading (arms layer, head, torso, eyes).
"""
import json, os, sys
import numpy as np

DATA = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mh/mhrepo/makehuman/data'
OUT = os.path.dirname(os.path.abspath(__file__))

def load_obj(path):
    V, groups, cur = [], {}, None
    for l in open(path):
        if l.startswith('v '):
            V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):
            cur = l.split()[1]
        elif l.startswith('f '):
            groups.setdefault(cur, []).append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
    return np.array(V), groups

def load_target(name):
    d = {}
    for l in open(os.path.join(DATA, 'targets', name)):
        if l[0] == '#' or not l.strip():
            continue
        i, x, y, z = l.split()
        d[int(i)] = (float(x), float(y), float(z))
    return d

def apply(V, name, w):
    if w == 0:
        return
    for i, dv in load_target(name).items():
        V[i] += w * np.array(dv)

# a South Asian look: MakeHuman's three ethnic face/body sets blended
ETH = {'caucasian': 0.5, 'african': 0.25, 'asian': 0.25}

def build(sex):
    V, G = load_obj(os.path.join(DATA, '3dobjs', 'base.obj'))
    g = 'female' if sex == 'female' else 'male'
    for e, w in ETH.items():
        apply(V, f'macrodetails/{e}-{g}-young.target', w)
    apply(V, f'macrodetails/height/{g}-young-averagemuscle-averageweight-maxheight.target', 0.35)
    apply(V, f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions.target', 1.0)
    # face: a softer, more feminine face for the woman (larger, more open eyes, fuller lips, finer nose and jaw)
    face = {
        'female': {'eyes/l-eye-scale-incr': 0.35, 'eyes/r-eye-scale-incr': 0.35, 'eyes/l-eye-height2-incr': 0.5, 'eyes/r-eye-height2-incr': 0.5,
                   'mouth/mouth-lowerlip-volume-incr': 0.45, 'mouth/mouth-upperlip-volume-incr': 0.45, 'nose/nose-scale-horiz-decr': 0.25,
                   'nose/nose-point-width-decr': 0.35, 'nose/nose-volume-decr': 0.25, 'chin/chin-width-decr': 0.35, 'head/head-oval': 0.6,
                   'cheek/l-cheek-bones-incr': 0.3, 'cheek/r-cheek-bones-incr': 0.3},
        'male': {'eyes/l-eye-height2-incr': 0.3, 'eyes/r-eye-height2-incr': 0.3, 'eyes/l-eye-scale-incr': 0.15, 'eyes/r-eye-scale-incr': 0.15},
    }[sex]
    for t, w in face.items():
        apply(V, t + '.target', w)
    skel = json.load(open(os.path.join(DATA, 'rigs', 'default.mhskel')))
    W = json.load(open(os.path.join(DATA, 'rigs', 'default_weights.mhw')))['weights']
    joint = lambda n: V[skel['joints'][n]].mean(0)
    n = len(V)
    def wsum(pred):
        a = np.zeros(n)
        for b, lst in W.items():
            if pred(b):
                for i, w in lst:
                    a[i] += w
        return np.clip(a, 0, 1)
    # pose: lower both arms from MakeHuman's rest pose to a relaxed A-pose, a slight bend at the elbow
    for side, s in (('L', 1), ('R', -1)):
        chain = ('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')
        arm = wsum(lambda b: b.endswith('.' + side) and b.startswith(chain))
        fore = wsum(lambda b: b.endswith('.' + side) and b.startswith(chain[1:]))
        sh = joint(f'upperarm01.{side}____head')
        el = joint(f'lowerarm01.{side}____head')
        cur = np.arctan2(abs(el[0] - sh[0]), sh[1] - el[1])  # angle from straight down
        target = 0.30
        a = -s * (cur - target)
        c, si = np.cos(a), np.sin(a)
        R = np.array([[c, -si, 0], [si, c, 0], [0, 0, 1]])
        mask = arm > 0
        P = V[mask] - sh
        V[mask] = V[mask] + arm[mask, None] * ((P @ R.T) + sh - V[mask])
        # forearm: a little forward and toward the body at the elbow
        el = (el - sh) @ R.T + sh
        b = 0.12
        Rb = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
        m2 = fore > 0
        P = V[m2] - el
        V[m2] = V[m2] + fore[m2, None] * ((P @ Rb.T) + el - V[m2])
    # legs: bring the feet in under the hips (MakeHuman's rest stance is wide)
    for side, s in (('L', 1), ('R', -1)):
        leg = wsum(lambda b: b.endswith('.' + side) and b.startswith(('upperleg', 'lowerleg', 'foot', 'toe')))
        hip = joint(f'upperleg01.{side}____head')
        ank = joint(f'foot.{side}____head')
        want = (0.075 if sex == 'female' else 0.095) * 10  # ankle offset from the centre line, dm
        a = -s * (np.arctan2(abs(ank[0]) - abs(hip[0]), hip[1] - ank[1]) - np.arctan2(want - abs(hip[0]), hip[1] - ank[1]))
        c, si = np.cos(a), np.sin(a)
        R = np.array([[c, -si, 0], [si, c, 0], [0, 0, 1]])
        m = leg > 0
        P = V[m] - hip
        V[m] = V[m] + leg[m, None] * ((P @ R.T) + hip - V[m])
    # regions for shading
    arms = wsum(lambda b: b.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')))
    head = wsum(lambda b: b in ('head', 'jaw') or b.startswith(('oculi', 'orbicularis', 'oris', 'levator', 'risorius', 'special', 'eye', 'tongue')))
    hands = wsum(lambda b: b.startswith(('wrist', 'finger', 'metacarpal')))
    feet = wsum(lambda b: b.startswith(('foot', 'toe')))
    torso = wsum(lambda b: b.startswith(('spine', 'pelvis', 'root', 'breast', 'clavicle')))
    legs = wsum(lambda b: b.startswith(('upperleg',)))
    # skinning groups for the live 3D avatar (src/studio/realBody.ts): upper arm, forearm + hand, thigh, shin + foot, per side
    skin = {}
    for side in ('L', 'R'):
        skin['ua' + side] = wsum(lambda b: b.endswith('.' + side) and b.startswith('upperarm'))
        skin['fa' + side] = wsum(lambda b: b.endswith('.' + side) and b.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')))
        skin['th' + side] = wsum(lambda b: b.endswith('.' + side) and b.startswith('upperleg'))
        skin['sh' + side] = wsum(lambda b: b.endswith('.' + side) and b.startswith(('lowerleg', 'foot', 'toe')))
    # eyes: centre and radius of the eye helper spheres
    eyes = []
    for side in ('l', 'r'):
        idx = np.unique(np.concatenate(G[f'helper-{side}-eye']))
        c = V[idx].mean(0)
        eyes.append({'c': (c / 10).round(5).tolist(), 'r': float(np.linalg.norm(V[idx] - c, axis=1).mean() / 10)})
    # body faces only (helpers are fitting proxies), quads split in two
    tris = []
    for f in G['body']:
        tris.append([f[0], f[1], f[2]])
        if len(f) == 4:
            tris.append([f[0], f[2], f[3]])
    used = np.unique(np.array(tris))
    remap = -np.ones(n, dtype=int)
    remap[used] = np.arange(len(used))
    T = remap[np.array(tris)]
    P = V[used] / 10  # decimetres -> metres
    P[:, 1] -= P[:, 1].min()
    for e in eyes:
        e['c'][1] -= float(V[used][:, 1].min() / 10)
    joints = {k: (joint(k + '____head') / 10).round(5).tolist() for k in ('upperarm01.L', 'upperarm01.R', 'neck01', 'head', 'spine03', 'pelvis.L', 'lowerleg01.L', 'foot.L', 'breast.L', 'upperleg01.L', 'spine01', 'spine02',
                                                   'lowerarm01.L', 'lowerarm01.R', 'wrist.L', 'wrist.R', 'upperleg01.R', 'lowerleg01.R', 'foot.R')}
    joints['breastTip.L'] = (joint('breast.L____tail') / 10).round(5).tolist()
    for v in joints.values():
        v[1] -= float(V[used][:, 1].min() / 10)
    q = lambda a: np.round(a[used], 3).tolist()
    out = {
        'source': 'MakeHuman base mesh + macro targets + default rig, CC0 1.0',
        'pos': np.round(P, 5).ravel().tolist(), 'tri': T.ravel().tolist(),
        'arm': q(arms), 'head': q(head), 'hand': q(hands), 'foot': q(feet), 'torso': q(torso), 'leg': q(legs),
        'eyes': eyes, 'joints': joints, 'skin': {k: q(v) for k, v in skin.items()},
    }
    json.dump(out, open(os.path.join(OUT, f'{sex}.json'), 'w'), separators=(',', ':'))
    print(sex, len(P), len(T), 'height', P[:, 1].max().round(3))

for s in ('female', 'male'):
    build(s)
