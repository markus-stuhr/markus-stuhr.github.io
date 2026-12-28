#!/usr/bin/env python3
"""Baut models/props.glb und models/anims.glb aus dem Asset-Katalog (KayKit, CC0).

props.glb  alle Dungeon-Teile und Waffen als benannte Knoten, Texturen nur einmal
anims.glb  nur die genutzten Clips (Rotationen, dazu root/hips-Position)
Aufruf: python3 build_models.py [Pfad zu illstyles-assets/public/assets/models]
"""
import json, os, shutil, struct, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/Repos/illstyles-assets/public/assets/models')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
DUN = 'KayKit_Dungeon_Pack_1.1_FREE/Assets/gltf/'
HAL = 'KayKit_HalloweenBits_1.0_FREE/Assets/gltf/'
ADV = 'KayKit_Adventurers_2.0_FREE/Assets/gltf/'
WEA = 'KayKit_FantasyWeaponsBits_1.0_FREE/Assets/gltf/'
SKE = 'KayKit_Skeletons_1.1_FREE/assets/gltf/'
PROPS = {
  DUN: '''wall wall_arched wall_cracked wall_broken wall_pillar wall_gated wall_archedwindow_gated wall_doorway
    pillar pillar_decorated column floor_tile_large floor_tile_large_rocks floor_tile_small floor_tile_small_broken_A floor_tile_small_broken_B
    floor_tile_small_weeds_A floor_tile_big_grate banner_patternA_blue banner_triple_blue banner_shield_blue
    banner_patternC_green banner_triple_green banner_shield_green torch_mounted candle_triple candle_melted candle_thin
    rubble_large rubble_half chest_gold coin_stack_large coin_stack_small barrel_large barrel_small_stack crates_stacked sword_shield sword_shield_gold
    sword_shield_broken barrier barrier_column stairs_wide table_medium_broken keg_decorated'''.split(),
  HAL: '''arch_gate coffin coffin_decorated skull skull_candle ribcage bone_A bone_B bone_C shrine_candles gravestone
    grave_A_destroyed gravemarker_B lantern_standing post_skull tree_dead_medium tree_dead_small plaque_candles crypt'''.split(),
  ADV: 'sword_1handed sword_2handed_color shield_badge_color shield_square_color staff wand spellbook_open axe_2handed dagger'.split(),
  WEA: 'spear_A halberd hammer_B hammer_C sword_E sword_C staff_B'.split(),
  SKE: 'Skeleton_Blade Skeleton_Axe Skeleton_Staff Skeleton_Shield_Small_A Skeleton_Shield_Large_A Skeleton_Shield_Large_B'.split(),
}
PREFIX = {DUN: 'd_', HAL: 'h_', ADV: 'w_', WEA: 'w_', SKE: 'w_'}
RIG = 'KayKit_Character_Animations_1.1/Animations/gltf/Rig_Medium/Rig_Medium_'
CLIPS = {
  'General': 'Death_A Death_B Hit_A Hit_B Idle_A Idle_B Interact Throw Use_Item Spawn_Air Spawn_Ground',
  'MovementBasic': 'Running_A Running_B Walking_A Walking_B Walking_C Jump_Full_Short Jump_Full_Long Jump_Idle Jump_Land',
  'MovementAdvanced': 'Dodge_Backward Dodge_Forward Dodge_Left Dodge_Right Crouching Running_Strafe_Left Running_Strafe_Right Sneaking Walking_Backwards',
  'CombatMelee': '''Melee_1H_Attack_Chop Melee_1H_Attack_Jump_Chop Melee_1H_Attack_Slice_Diagonal Melee_1H_Attack_Slice_Horizontal
    Melee_1H_Attack_Stab Melee_2H_Attack_Chop Melee_2H_Attack_Slice Melee_2H_Attack_Spin Melee_2H_Attack_Spinning Melee_2H_Attack_Stab Melee_2H_Idle
    Melee_Block Melee_Block_Attack Melee_Block_Hit Melee_Blocking Melee_Dualwield_Attack_Chop Melee_Dualwield_Attack_Slice
    Melee_Unarmed_Attack_Kick Melee_Unarmed_Attack_Punch_A Melee_Unarmed_Idle''',
  'CombatRanged': 'Ranged_Magic_Raise Ranged_Magic_Shoot Ranged_Magic_Spellcasting Ranged_Magic_Spellcasting_Long Ranged_Magic_Summon',
  'Tools': 'Pickaxing',
  'Simulation': 'Cheering Sit_Chair_Idle Lie_StandUp',
  'Special': 'Skeletons_Awaken_Floor Skeletons_Death Skeletons_Idle Skeletons_Spawn_Ground Skeletons_Taunt Skeletons_Taunt_Longer Skeletons_Walking',
}
CT = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def load(path):
    b = open(path, 'rb').read()
    if path.endswith('.glb'):
        n = struct.unpack('<I', b[12:16])[0]
        return json.loads(b[20:20 + n]), [b[28 + n:]]
    j = json.loads(b)
    return j, [open(os.path.join(os.path.dirname(path), x['uri']), 'rb').read() for x in j['buffers']]

class Pack:
    def __init__(s):
        s.bin = bytearray(); s.j = {'asset': {'version': '2.0', 'generator': 'grimvault'}, 'scene': 0, 'scenes': [{'nodes': []}],
            'nodes': [], 'bufferViews': [], 'accessors': []}
        s.img = {}
    def view(s, data, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.bin), 'byteLength': len(data)}
        if target: v['target'] = target
        s.bin += data; s.j['bufferViews'].append(v)
        return len(s.j['bufferViews']) - 1
    def acc(s, j, bufs, i, target=None):
        a = dict(j['accessors'][i]); v = j['bufferViews'][a['bufferView']]
        size = CT[a['componentType']] * NC[a['type']]; stride = v.get('byteStride') or size
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); buf = bufs[v['buffer']]
        data = b''.join(buf[o + k * stride:o + k * stride + size] for k in range(a['count'])) if stride != size else buf[o:o + size * a['count']]
        a.pop('byteOffset', None); a['bufferView'] = s.view(data, target)
        s.j['accessors'].append(a); return len(s.j['accessors']) - 1
    def write(s, name):
        while len(s.bin) % 4: s.bin.append(0)
        s.j['buffers'] = [{'byteLength': len(s.bin)}]
        js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(s.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(s.bin), 0x004E4942) + s.bin)
        print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

def props():
    p = Pack(); p.j.update(meshes=[], materials=[], textures=[], images=[], samplers=[{'magFilter': 9729, 'minFilter': 9987}])
    for d, names in PROPS.items():
        for n in names:
            path = SRC + '/' + d + n + '.gltf'
            j, bufs = load(path); mats = []
            for m in j['materials']:
                uri = j['images'][j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']
                if uri not in p.img:
                    v = p.view(open(os.path.join(os.path.dirname(path), uri), 'rb').read())
                    p.j['images'].append({'mimeType': 'image/png', 'bufferView': v}); p.j['textures'].append({'sampler': 0, 'source': len(p.j['images']) - 1})
                    p.j['materials'].append({'name': uri[:-4], 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(p.j['textures']) - 1}, 'metallicFactor': 0, 'roughnessFactor': .8}})
                    p.img[uri] = len(p.j['materials']) - 1
                mats.append(p.img[uri])
            mb = len(p.j['meshes'])
            for m in j['meshes']:
                p.j['meshes'].append({'name': m['name'], 'primitives': [{
                    'attributes': {k: p.acc(j, bufs, v, 34962) for k, v in q['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0')},
                    'indices': p.acc(j, bufs, q['indices'], 34963), 'material': mats[q.get('material', 0)]} for q in m['primitives']]})
            nb = len(p.j['nodes'])
            for x in j['nodes']:
                y = {k: v for k, v in x.items() if k in ('translation', 'rotation', 'scale')}
                y['name'] = PREFIX[d] + x['name'].replace('.', '_')
                if 'mesh' in x: y['mesh'] = x['mesh'] + mb
                if 'children' in x: y['children'] = [c + nb for c in x['children']]
                p.j['nodes'].append(y)
            roots = [r + nb for r in j['scenes'][0]['nodes']]
            for r in roots: p.j['nodes'][r]['name'] = PREFIX[d] + n
            p.j['scenes'][0]['nodes'] += roots
    p.write('props.glb')

def anims():
    p = Pack(); p.j['animations'] = []; idx = {}
    for part, names in CLIPS.items():
        j, bufs = load(SRC + '/' + RIG + part + '.glb'); have = {a['name']: a for a in j['animations']}
        for n in names.split():
            a = have[n]; out = {'name': n, 'channels': [], 'samplers': []}; times = {}
            for c in a['channels']:
                bone = j['nodes'][c['target']['node']]['name']; path = c['target']['path']
                if not (path == 'rotation' or (path == 'translation' and bone in ('root', 'hips'))): continue
                if bone not in idx:
                    idx[bone] = len(p.j['nodes']); p.j['nodes'].append({'name': bone}); p.j['scenes'][0]['nodes'].append(idx[bone])
                q = a['samplers'][c['sampler']]
                if q['input'] not in times: times[q['input']] = p.acc(j, bufs, q['input'])
                out['samplers'].append({'input': times[q['input']], 'output': p.acc(j, bufs, q['output']), 'interpolation': q.get('interpolation', 'LINEAR')})
                out['channels'].append({'sampler': len(out['samplers']) - 1, 'target': {'node': idx[bone], 'path': path}})
            p.j['animations'].append(out)
    p.write('anims.glb')

COPY = ['KayKit_Adventurers_2.0_FREE/Characters/gltf/' + n + '.glb' for n in ('Knight', 'Mage', 'Ranger', 'Rogue_Hooded')] + \
  ['KayKit_Skeletons_1.1_FREE/characters/gltf/Skeleton_' + n + '.glb' for n in ('Mage', 'Minion', 'Warrior')] + \
  ['Custom_Characters/Characters/gltf/Redhead_Adventurer.glb'] + \
  ['Quaternius Ultimate Animated Animal Pack/glTF/' + n + '.glb' for n in ('Horse', 'Horse_White')]
os.makedirs(OUT, exist_ok=True)
for c in COPY: shutil.copy(SRC + '/' + c, OUT)
props(); anims()
