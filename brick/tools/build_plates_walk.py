"""Gemeinsam: LDraw-Datei ablaufen, Flächen und Noppen getrennt sammeln."""
import re
from bake_catalog import find_dat, mat_apply, mat_mul, parse_matrix_line

STUD = re.compile(r'stud\w*\.dat$')
def walk(path, m, tris, studs):
    for line in path.read_text(errors='replace').splitlines():
        p = line.split()
        if not p: continue
        if p[0] == '1' and len(p) >= 15:
            lm, name = parse_matrix_line(p); c = mat_mul(m, lm); f = find_dat(name)
            if STUD.search(name.lower()) and 'stug' not in name.lower():
                if not re.search(r'stud[34]', name.lower()) and c[5] > .99: studs.append(mat_apply(c, 0, 0, 0))     # stud3/stud4 = Röhren unten
            elif f: walk(f, c, tris, studs)
        elif p[0] in '34' and p[0] != '0':
            n = int(p[0]); v = [mat_apply(m, *map(float, p[2 + 3 * i:5 + 3 * i])) for i in range(n)]
            tris.append(v[:3]);  n == 4 and tris.append([v[0], v[2], v[3]])
