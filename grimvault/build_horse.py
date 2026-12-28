#!/usr/bin/env python3
"""Verkleinert das Comic-Pferd fürs Web -> models/Horse_Toon.glb
Quelle: "Cartoon Horse with animations" von Jungle Jim, CC BY 4.0
https://sketchfab.com/3d-models/cartoon-horse-with-animations-1210663c398745cb9898e7d66fa51500
Aufruf: python3 build_horse.py heruntergeladen.glb   (nutzt sips von macOS)
"""
import json, os, struct, subprocess, sys, tempfile
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); raw = b[28 + n:]
out = bytearray(); views, accs = [], []
CT = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def view(d):
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d)}); out.extend(d); return len(views) - 1
seen = {}
def acc(i):
    if i in seen: return seen[i]
    a = dict(j['accessors'][i]); v = j['bufferViews'][a['bufferView']]; s = CT[a['componentType']] * NC[a['type']]; st = v.get('byteStride', s); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    a['bufferView'] = view(b''.join(raw[o + k * st:o + k * st + s] for k in range(a['count']))); a.pop('byteOffset', None); accs.append(a); seen[i] = len(accs) - 1; return seen[i]
m = j['materials'][0]; tex = m['pbrMetallicRoughness']['baseColorTexture']['index']; iv = j['bufferViews'][j['images'][j['textures'][tex]['source']]['bufferView']]
with tempfile.TemporaryDirectory() as d:
    p, q = d + '/a.png', d + '/a.jpg'; o = iv.get('byteOffset', 0); open(p, 'wb').write(raw[o:o + iv['byteLength']])
    subprocess.run(['sips', '-Z', '1024', '-s', 'format', 'jpeg', '-s', 'formatOptions', '88', p, '--out', q], check=True, stdout=subprocess.DEVNULL); jpg = open(q, 'rb').read()
for me in j['meshes']:
    for p in me['primitives']: p['attributes'] = {k: acc(v) for k, v in p['attributes'].items() if k != 'TANGENT'}; p['indices'] = acc(p['indices'])
for s in j['skins']: s['inverseBindMatrices'] = acc(s['inverseBindMatrices'])
for a, name in zip(j['animations'], ['Walk', 'Stand']):
    a['name'] = name
    for s in a['samplers']: s['input'] = acc(s['input']); s['output'] = acc(s['output'])
g = {k: j[k] for k in ('nodes', 'scenes', 'scene', 'skins', 'animations', 'meshes')}
g.update(asset={**j['asset'], 'generator': 'grimvault build_horse.py'}, materials=[{'name': 'Horse', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}}],
  textures=[{'source': 0}], images=[{'mimeType': 'image/jpeg', 'bufferView': view(jpg)}], accessors=accs, bufferViews=views, buffers=[{'byteLength': len(out)}])
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); out += b'\0' * (-len(out) % 4)
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models/Horse_Toon.glb')
open(f, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(js) + len(out), len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + out); print(os.path.getsize(f) // 1024, 'KB')
