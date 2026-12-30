#!/usr/bin/env python3
"""Hängt die Gruppe „Klipse & Gelenke“ und einzelne Fahrzeugteile an data/forms.json an (mehrfach ausführbar)."""
import json, os
from pathlib import Path
R = Path(__file__).parent.parent; f = json.load(open(R / 'data/forms.json'))
JOIN = [('3937', 'Scharnier 1×2, Unterteil'), ('3938', 'Scharnier 1×2, Oberteil'), ('6134', 'Scharnier 2×2, Oberteil'), ('44301a', 'Klick-Scharnier 1×2, ein Finger'), ('44302a', 'Klick-Scharnier 1×2, zwei Finger'),
        ('4275b', 'Scharnierplatte 1×2, drei Finger'), ('4276b', 'Scharnierplatte 1×2, zwei Finger'), ('2429', 'Drehscharnier-Platte 1×4, unten'), ('2430', 'Drehscharnier-Platte 1×4, oben'),
        ('3831', 'Drehscharnier-Stein 1×4, unten'), ('3830', 'Drehscharnier-Stein 1×4, oben'), ('87994', 'Stab 3 lang'), ('30374', 'Stab 4 lang'), ('63965', 'Stab 6 lang'), ('78258', 'Stab 2 lang mit Anschlag'),
        ('48729b', 'Stab mit Klips'), ('11090', 'Rohr mit Klips'), ('60475b', 'Stein 1×1 mit senkrechtem Klips'), ('90370', 'Mikrofon'), ('30162', 'Fernglas'), ('80179', 'Löffel (Außenspiegel)'),
        ('15210', 'Schild 2×2 mit Klips'), ('80326', 'Fahne 2×2 mit Klipsen'), ('6541', 'Technic-Stein 1×1 mit Loch'), ('3700', 'Technic-Stein 1×2 mit Loch'), ('3701', 'Technic-Stein 1×4 mit Löchern'),
        ('3673', 'Pin'), ('2780', 'Pin mit Reibung'), ('4274', 'Halber Pin'), ('6558', 'Langer Pin'), ('3749', 'Achs-Pin'), ('32062', 'Achse 2 lang'), ('4519', 'Achse 3 lang'), ('3705', 'Achse 4 lang'),
        ('6587', 'Achse 3 lang mit Noppe'), ('89678', 'Halber Pin mit Noppe'), ('6536', 'Kreuzblock 1×2, Achse und Pin'), ('99021', 'Kreuzverbinder mit Stab'), ('54657', 'Klick-Scharnierplatte 1×2, zwei Finger'),
        ('93609', 'Skelettarm mit Klipsen'), ('87618', 'Stange mit Griff'), ('64644', 'Fernrohr'), ('2614', 'Angel (Antenne)'), ('89522', 'Horn, gedreht'), ('11253', 'Rollschuh')]
CAR = [('3385', 'Autoboden 6×12 mit Seitennoppen'), ('3387', 'Kotflügel 4×2½×2'), ('65633', 'Windschutzscheibe 6×6×1⅓'), ('3829c01', 'Lenkrad mit Konsole'), ('98282', 'Kotflügel 4×2½×1'), ('16091', 'Lenkrad, flach'), ('30925', 'Platte 1×2 mit Spoiler'), ('60592', 'Fenster 1×2×2'), ('60032', 'Fenster 1×2×2 mit Bohrungen'), ('60601', 'Scheibe für Fenster 1×2×2')]
have = {p['id'] for c in f['categories'] if c['id'] != 90 for p in c['parts']}
def form(i, de):
    b = json.load(open(R / f'catalog/geo/{i}.json'))['bbox']; n = open(R / f'ldraw/parts/{i}.dat').readline()[2:].strip()
    return {'id': i, 'n': ' '.join(n.split()), 'w': max(1, round((b[3] - b[0]) / 20)), 'd': max(1, round((b[5] - b[2]) / 20)), 't': 'brick', 'de': de}
f['categories'] = [c for c in f['categories'] if c['id'] != 90]
at = next(i for i, c in enumerate(f['categories']) if c['id'] == 29); f['categories'][at]['parts'] += [form(*p) for p in CAR if p[0] not in have]
f['categories'].insert(at + 1, {'id': 90, 'label': 'Klipse & Gelenke', 'parts': [form(*p) for p in JOIN if p[0] not in have]})
rad = f['categories'][at]['parts']
if 'sc-14769' not in have:
    k = max(i for i, p in enumerate(rad) if p['id'].startswith('sc-')); rad.insert(k + 1, {**rad[k], 'id': 'sc-14769', 'n': 'Speed Champions Wheel 18976 with Tile 14769', 'de': 'Speed-Rad 24 mm, glatte Radkappe'})
json.dump(f, open(R / 'data/forms.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(sum(len(c['parts']) for c in f['categories'])); print(','.join(i for i, _ in JOIN + CAR if not os.path.exists(R / f'catalog/thumb/{i}.webp')))
