#!/usr/bin/env python3
"""Erzeugt data/forms.json für die Teileauswahl im Builder.

Eine Zeile pro Gussform (Druckvarianten gebündelt), nur Formen mit 3D-Modell.
Namen werden regelbasiert übersetzt. Lässt sich ein Name nicht vollständig
übersetzen, bleibt er englisch (kein Kauderwelsch); gesucht wird in beidem.

  python3 tools/build_forms.py [--missing]   # --missing listet Unübersetztes
"""
import collections, csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Räder (selbst modelliert in wheels.js) und alles, was dazugehört, in einer eigenen Kategorie
WHEELS = [('wheel-15-6', 'Kleines Rad mit Profil, 15 mm', 'Wheel 8 x 6 with Tyre 15 x 6'), ('wheel-14-6', 'Schmales Speichenrad, 14 mm', 'Wheel 11 x 6 with Tyre 14 x 6'),
          ('wheel-14-9', 'Breites glattes Rad, 14 mm', 'Wheel 8 x 9 with Tyre 14 x 9'), ('wheel-21-10', 'Sportrad, 21 mm', 'Wheel 14 x 9.9 with Tyre 21 x 9.9'),
          ('wheel-21-12', 'Geländerad mit Profil, 21 mm', 'Wheel 11 x 12 with Tyre 21 x 12')]
CAPS = {'18978a': '5 Speichen', '18978b': '10 schräge Speichen', '18979a': '7 Y-Speichen', '18979b': '10 Speichen', '24308a': '10 Doppelspeichen', '24308b': '10 Y-Speichen', '29117a': '5 breite Speichen', '29117b': '5 geteilte Speichen'}
WHEELS = [('sc', 'Speed-Rad 24 mm, ohne Radkappe', 'Speed Champions Wheel 11 x 18 with Tyre 24 x 11')] + [('sc-' + c, 'Speed-Rad 24 mm, ' + n, f'Speed Champions Wheel 18976 with Cover {c}') for c, n in CAPS.items()] + WHEELS
# Autoteile mit Einrastdaten aus data/cars.json: deutscher Name, Bauart
CARS = {'52037': 'Autoboden 6×16, für 8 Noppen breite Autos', '28324': 'Autoboden 6×12 mit Radausschnitten', '52036': 'Autoboden 4×12 mit Radausschnitten', '65634': 'Autoboden 6×12 mit Mulde', '24151': 'Radkasten-Boden 4×4',
        '18974': 'Radkasten 4×2½, hoch', '35789': 'Radkasten 4×2½, rund', '50745': 'Radkasten 4×2½ mit Platte', '49097': 'Radkasten 3×2½, flach', '28326': 'Kotflügel 3×4 mit Platte', '98835': 'Kotflügel 3×4, vorn gewölbt', '93587': 'Kotflügel 3×4, gewölbt',
        '3788': 'Kotflügel 2×4 mit Noppen', '3787': 'Kotflügel 2×4, glatt', '60212': 'Kotflügel 2×4 mit Loch', '47755': 'Kotflügel-Keil 3×4', '79756': 'Bogenleiste 1×4',
        '35299': 'Windschutzscheibe 3×6×1, flach gewölbt', '2437': 'Windschutzscheibe 3×4×1⅓', '4866': 'Windschutzscheibe 3×4×1⅓ mit Dach', '3823': 'Windschutzscheibe 2×4×2', '84954': 'Windschutzscheibe 3×4×3', '72475': 'Windschutzscheibe 3×4×4'}
VEHICLE = {'4600': 'Achsplatte 2×2', '6157': 'Achsplatte 2×2, breit', '2926': 'Achsplatte 1×4', '4488': 'Radhalter 2×2, einseitig', '66897': 'Radhalter 1×2, einseitig',
           '11002': 'Achsplatte 2×2, breit (Variante 2)', '39767': 'Achsplatte 2×2, breit (Variante 3)', '67688': 'Radhalter 2×2, einseitig (Variante 2)', '21445': 'Radhalter 1×2, einseitig (Variante 2)',
           '7035': 'Fahrzeugboden 4×14', '5801': 'Fahrzeugboden 6×12'}
CATS = [  # Reihenfolge in der App: häufig gebrauchte zuerst
    (11, 'Steine'), (14, 'Platten'), (19, 'Fliesen'), (3, 'Dachsteine'), (37, 'Bögen & Rundungen'),
    (20, 'Rundsteine'), (21, 'Rundplatten'), (67, 'Rundfliesen'), (5, 'Spezialsteine'), (9, 'Spezialplatten'),
    (15, 'Spezialfliesen'), (49, 'Flügelplatten'), (6, 'Keilsteine'), (23, 'Wandelemente'),
    (32, 'Stangen & Zäune'), (1, 'Grundplatten')]

# Teilebezeichnung am Namensanfang (längste zuerst geprüft)
HEADS = {
    'Brick': 'Stein', 'Plate': 'Platte', 'Tile': 'Fliese', 'Baseplate': 'Grundplatte', 'Thin Baseplate': 'Dünne Grundplatte',
    'Baseplate Raised': 'Erhöhte Grundplatte', 'Baseplate Ramp': 'Grundplatte mit Rampe', 'Baseplate Special': 'Spezial-Grundplatte',
    'Slope': 'Dachstein', 'Slope Inverted': 'Umgekehrter Dachstein', 'Slope Curved': 'Gewölbter Dachstein', 'Brick Sloped': 'Schrägstein',
    'Slope Curved Inverted': 'Umgekehrter gewölbter Dachstein',
    'Brick Curved': 'Gewölbter Stein', 'Brick Arch': 'Bogenstein', 'Brick Special Arch': 'Bogenstein', 'Arch': 'Bogen',
    'Brick Special': 'Spezialstein', 'Brick Special Octagonal': 'Achteckiger Spezialstein', 'Braille Brick': 'Braille-Stein',
    'Brick Soft': 'Weicher Stein', 'Brick Round': 'Rundstein', 'Brick Round Corner': 'Runder Eckstein', 'Brick Round Corner, Curved': 'Gewölbter runder Eckstein',
    'Brick Round Curved': 'Gewölbter Rundstein', 'Plate Special': 'Spezialplatte', 'Plate Special Round': 'Runde Spezialplatte',
    'Plate Round': 'Rundplatte', 'Plate Round Half': 'Halbrunde Platte', 'Plate Round Corner': 'Eckplatte rund', 'Plate Round Corners': 'Platte mit runden Ecken',
    'Plate Round Corners Double': 'Platte mit zwei runden Ecken', 'Plate Round Corner Left': 'Eckplatte rund links', 'Plate Round Corner Right': 'Eckplatte rund rechts',
    'Plate Angled': 'Winkelplatte', 'Tile Special': 'Spezialfliese', 'Tile Round': 'Rundfliese', 'Tile Round Corners': 'Fliese mit runden Ecken',
    'Tile 45° Cut': 'Fliese, 45° geschnitten,', 'Dish': 'Schüssel', 'Cone': 'Kegel', 'Cone Half': 'Halbkegel', 'Cylinder': 'Zylinder', 'Cylinder Half': 'Halbzylinder',
    'Dome Hemisphere': 'Halbkugel', 'Hemisphere': 'Halbkugel', 'Wedge': 'Keilstein', 'Wedge Sloped': 'Schräger Keilstein', 'Wedge Sloped Inverted': 'Umgekehrter schräger Keilstein',
    'Wedge Curved': 'Gewölbter Keilstein', 'Wedge Curved Inverted': 'Umgekehrter gewölbter Keilstein', 'Wedge Tile': 'Keilfliese', 'Wedge Plate': 'Flügelplatte', 'Wedge, Plate': 'Flügelplatte',
    'Wing Plate': 'Flügelplatte', 'Panel': 'Wandelement', 'Bracket': 'Winkel', 'Fence': 'Zaun', 'Fence Lattice': 'Gitterzaun', 'Fence Spindled': 'Sprossenzaun', 'Fence Gate': 'Zauntor',
    'Fabuland Fence': 'Fabuland-Zaun', 'Bar': 'Stange', 'Ladder': 'Leiter', 'Stairs': 'Treppe', 'Antenna': 'Antenne', 'Lamp Post': 'Laternenpfahl', 'Lattice': 'Gitter',
    'Support': 'Stütze', 'Cockpit': 'Cockpit', 'Car Base': 'Fahrzeugboden', 'Castle Turret Top': 'Burgturm-Spitze', 'Tower Roof': 'Turmdach', 'Roof / Tower': 'Turmdach',
    'Sports Field Section': 'Spielfeld-Teil', 'Track System, Straight Track': 'Bahnsystem, gerades Stück', 'Track System, Ramp Track': 'Bahnsystem, Rampe',
    'Sports Net': 'Sportnetz', 'Homemaker Windowsill': 'Fensterbank', 'Gate': 'Tor', 'Wheel': 'Rad', 'Turntable': 'Drehteller', 'Hinge': 'Scharnier',
}
# Zusätze; Schlüssel klein geschrieben. Dativ nach „mit“/„ohne“ steckt in der Übersetzung.
WORDS = {
    'cheese slope': 'Käseecke', 'flat top': 'oben flach', '1 stud': '1 Noppe', 'cross': 'Kreuz', 'hollow': 'hohl', 'half dome': 'Halbkuppel', 'side handle': 'Griff an der Seite', 'wide': 'breit', 'long': 'lang', 'front': 'Front',
    'inner ridges': 'Rippen innen', 'octagon': 'Achteck', 'sphere': 'Kugel', 'end slot': 'Schlitz am Ende', 'end slots': 'Schlitze am Ende', 'robot body': 'Roboterkörper', 'splat gear': 'Splat-Zahnrad', 'teeth': 'Zähne', '2 studs': '2 Noppen',
    'corner': 'Ecke', 'left': 'links', 'right': 'rechts', 'double': 'doppelt', 'triple': 'dreifach', 'inverted': 'umgekehrt', 'round': 'rund', 'curved': 'gewölbt',
    'smooth': 'glatt', 'open': 'offen', 'closed': 'geschlossen', 'solid': 'geschlossen', 'straight': 'gerade', 'octagonal': 'achteckig', 'hexagonal': 'sechseckig',
    'quarter': 'Viertel', 'half': 'halb', 'half circle': 'Halbkreis', 'half round': 'halbrund', 'quarter circle': 'Viertelkreis', 'quarter round': 'Viertelrund', 'circle': 'Kreis', 'heart': 'Herz', 'heart shape': 'Herzform',
    'cut corner': 'Ecke abgeschnitten', 'pointed': 'spitz', 'facet': 'Facette', 'facet top': 'facettiert', 'cutout': 'mit Aussparung', 'boat bow': 'Bootsbug', 'cockpit': 'Cockpit',
    'wing': 'Flügel', 'wing left': 'Flügel links', 'wing right': 'Flügel rechts', 'wing end': 'Flügelende', 'tail': 'Heck', 'shuttle': 'Shuttle', 'macaroni': 'Viertelbogen', 'grille': 'Gitter', 'triangle': 'Dreieck',
    'dome top': 'Kuppel', 'quarter dome': 'Viertelkuppel', 'quarter dome top': 'Viertelkuppel', 'curved top': 'oben gewölbt', 'ends': 'Enden', 'triple curved ends': 'dreifach gewölbte Enden',
    'triple curved': 'dreifach gewölbt', 'raised': 'erhöht', 'platform': 'Plattform', 'ramp': 'Rampe', 'convex': 'nach außen', 'concave': 'nach innen', 'quarter cylinder': 'Viertelzylinder', 'quarter saucer': 'Viertel-Untertasse',
    'sloped': 'schräg', 'corner convex': 'Außenecke', 'corner concave': 'Innenecke', 'double corner': 'Doppelecke', 'train roof': 'Zugdach', 'grooved': 'gerillt', 'palisade': 'Palisade', 'log': 'Baumstamm',
    'jumper': 'Jumper', 'jumper plate': 'Jumper', 'radar': 'Radarschüssel', 'exploriens': 'Exploriens', 'portal': 'Portal', 'ice': 'Eis', 'ice cream cone': 'Eistüte', 'cloud': 'Wolke', 'corner wall': 'Eckwand', 'rounded': 'abgerundet',
    'horizontal': 'waagerecht', 'vertical': 'senkrecht', 'ball turret': 'Geschützkuppel', 'full brick': 'volle Steinhöhe', 'rounded corners': 'runde Ecken', 'side panels': 'Seitenwände', 'road': 'Straße', 'inclined': 'geneigt',
    'octagonal opening': 'achteckige Öffnung', 'jagged edge': 'Zackenkante', 'bi-level': 'zweistufig', 'down': 'unten', 'up': 'oben', 'offset': 'versetzt', 'mickey mouse': 'Micky Maus', 'textured surface': 'strukturierte Oberfläche',
    'no studs': 'ohne Noppen', 'no top studs': 'ohne Noppen oben', 'studs on sides': 'Noppen an den Seiten', 'open studs': 'offene Noppen', 'open stud': 'offene Noppe', 'solid stud': 'geschlossene Noppe', 'solid studs': 'geschlossene Noppen',
    'hollow studs': 'hohle Noppen', 'hollow stud': 'hohle Noppe', 'no stud notches': 'ohne Noppenkerben', 'horizontal hollow studs': 'waagerechte hohle Noppen', 'curved front': 'gewölbter Front', 'cutouts': 'Aussparungen', 'cut out': 'Aussparung',
    'stairs': 'Treppe', 'straight open': 'gerade, offen', 'double / 33°': 'doppelt / 33°', 'truncated cone': 'Kegelstumpf', 'wall': 'Wand', 'sides': 'Seiten', 'curved sides': 'gewölbte Seiten', 'ornamental': 'verziert',
    'studs on 4 sides': 'Noppen an 4 Seiten', 'lattice curved': 'Gitter, gebogen', 'solar': 'Solar', 'sliding grill': 'Schiebegitter', 'jumper plate)': 'Jumper', 'rounded end': 'rundes Ende', 'stud notches': 'Noppenkerben',
}
WITH = {  # nach „mit“ / „ohne“ (Dativ bzw. artikellos)
    'cut corner': 'abgeschnittener Ecke', 'grille': 'Gitter', 'bottom pin': 'Pin unten', 'top pin': 'Pin oben', 'bottom cutout': 'Aussparung unten', 'side cutout': 'Aussparung an der Seite',
    'side pin holes': 'seitlichen Pin-Löchern', 'center hole': 'Mittelloch', 'hole in center': 'Loch in der Mitte', 'vertical clip': 'senkrechtem Clip', 'towball socket': 'Kugelpfanne', 'gate': 'Tor', 'curved sides': 'gewölbten Seiten',
    'fins': 'Flossen', 'bar down': 'Stange nach unten', 'bar up': 'Stange nach oben', 'side stud': 'Seitennoppe', 'recessed center': 'vertiefter Mitte', 'single solid stud': 'geschlossener Noppe', 'hollow bottom': 'hohlem Boden', 'lip': 'Lippe',
    'reduced knobs': 'reduzierten Noppen', '45° diagonal bar': '45°-Diagonalstange', 'studs on top': 'Noppen oben', 'studs on side': 'Noppen an der Seite', 'rim': 'Rand', 'shutter holder': 'Fensterladen-Halter',
    'groove': 'Rille', 'grooves': 'Rillen', 'hole': 'Loch', 'holes': 'Löchern', 'pin hole': 'Pin-Loch', 'pin holes': 'Pin-Löchern', 'pinholes': 'Pin-Löchern', 'axle hole': 'Achsloch', 'axle holes': 'Achslöchern', 'pins': 'Pins', 'pin': 'Pin',
    'stud': 'Noppe', 'studs': 'Noppen', 'open stud': 'offener Noppe', 'open studs': 'offenen Noppen', 'solid stud': 'geschlossener Noppe', 'solid studs': 'geschlossenen Noppen', 'hollow stud': 'hohler Noppe', 'hollow studs': 'hohlen Noppen',
    'center stud': 'Mittelnoppe', 'center studs': 'Mittelnoppen', 'side studs': 'Seitennoppen', 'top studs': 'Noppen oben', 'sunk studs': 'versenkten Noppen', 'raised studs': 'erhöhten Noppen', 'recessed studs': 'versenkten Noppen',
    'stud notch': 'Noppenkerbe', 'stud notches': 'Noppenkerben', 'stud notch left': 'Noppenkerbe links', 'stud notch right': 'Noppenkerbe rechts', 'underside stud notch': 'Noppenkerbe unten',
    'bottom tube': 'Röhre unten', 'bottom tubes': 'Röhren unten', 'central bottom tube': 'Mittelröhre unten', 'bottom tubes on edges': 'Röhren unten am Rand', 'smooth surface': 'glatter Oberfläche', 'cross supports': 'Querstreben', 'side supports': 'Seitenstützen',
    'clip': 'Clip', 'clips': 'Clips', 'clip vertical': 'senkrechtem Clip', 'clip horizontal': 'waagerechtem Clip', 'clips vertical': 'senkrechten Clips', 'clips horizontal': 'waagerechten Clips', 'clip light': 'Lampenclip',
    'handle': 'Griff', 'handles': 'Griffen', 'bar': 'Stange', 'bar handle': 'Griffstange', 'door rail': 'Türschiene', 'towball': 'Kugelkopf', 'towballs': 'Kugelköpfen', 'towball socket': 'Kugelpfanne', 'ball': 'Kugel', 'socket': 'Pfanne',
    'window': 'Fenster', 'arched window': 'Bogenfenster', 'door': 'Tür', 'opening': 'Öffnung', 'cutout': 'Aussparung', 'cutouts': 'Aussparungen', 'round cutout': 'runder Aussparung', 'quarter round cutouts': 'viertelrunden Aussparungen',
    'rounded corners': 'runden Ecken', 'rounded end': 'rundem Ende', 'rounded ends': 'runden Enden', 'rounded top': 'runder Spitze', 'curved top': 'gewölbter Oberseite', 'curved end left': 'gewölbtem Ende links', 'curved end right': 'gewölbtem Ende rechts', 'curved front': 'gewölbter Front', 'curved ends': 'gewölbten Enden',
    'masonry brick profile': 'Mauerwerk-Profil', 'studs on side': 'Noppen an einer Seite', 'studs on sides': 'Noppen an den Seiten', 'waffle bottom': 'Waffelboden', 'slots': 'Schlitzen', 'slot': 'Schlitz', 'window slot': 'Fensterschlitz',
    'recessed': 'Vertiefung', 'hook': 'Haken', 'ring': 'Ring', 'inside stud holder': 'Noppenhalter innen', 'bottom stud holder': 'Noppenhalter unten', 'bottom axle holder': 'Achshalter unten', 'inside axle holder': 'Achshalter innen', 'bottom cross': 'Kreuz unten', 'axle hole at bottom': 'Achsloch unten',
    'cross axle hole': 'Achsloch', 'wheels holder': 'Radhalter', 'wheel holder': 'Radhalter', 'step': 'Stufe', 'base': 'Sockel', 'vertical tooth': 'senkrechtem Zahn', 'tooth': 'Zahn', 'vertical teeth': 'senkrechten Zähnen', 'teeth': 'Zähnen', 'top groove': 'Rille oben', 'bottom groove': 'Rille unten',
    'inner ridges': 'Rippen innen', 'inside ridges': 'Rippen innen', 'rounded edges': 'runden Kanten', 'internal stopper': 'Stopper innen', 'crossholes': 'Kreuzlöchern', 'vertical bar': 'senkrechter Stange', 'horizontal bar': 'waagerechter Stange', 'photo clip': 'Fotoclip', 'motor opening': 'Motoröffnung', 'motor opening wide': 'breiter Motoröffnung',
    'corner pegs': 'Eckzapfen', 'channel': 'Kanal', 'worm gear hole': 'Schneckenrad-Loch', 'small holes': 'kleinen Löchern', 'center holes': 'Mittellöchern', 'arm up': 'Arm nach oben', 'long towball': 'langem Kugelkopf', 'side bar': 'Seitenstange', 'tubes': 'Röhren', 'bar holes': 'Stangenlöchern', 'top': 'Oberteil',
    'stud on 1 side': 'Noppe an 1 Seite', 'diagonal bar': 'Diagonalstange', 'cross opening': 'Kreuzöffnung', 'crenels': 'Zinnen', 'sides': 'Seiten', 'stud holder': 'Noppenhalter', 'side extensions': 'seitlichen Verlängerungen', 'coupling link double': 'doppelter Kupplung',
    'square underside anti-studs': 'eckigen Aufnahmen unten', 'side supports - hollow studs': 'Seitenstützen und hohlen Noppen', 'stud on side': 'Noppe an der Seite', 'studs on 1 side': 'Noppen an 1 Seite', 'studs on 2 sides': 'Noppen an 2 Seiten', 'studs on 4 sides': 'Noppen an 4 Seiten', 'studs on 3 edges': 'Noppen an 3 Kanten', 'studs on edges': 'Noppen am Rand', 'stud on end': 'Noppe am Ende',
}
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4'}
FR = {'1/3': '⅓', '2/3': '⅔', '1/2': '½', '5/6': '⅚', '1/6': '⅙', '3/4': '¾', '1/4': '¼'}
DIM = r'\d+(?:\.\d+)?(?: \d/\d)?(?:/\d)?'
SIZE = re.compile(rf'({DIM})\s*[xX]\s*({DIM})(?:\s*[xX]\s*({DIM}))?')


def num(s):
    m = re.fullmatch(r'(\d+) (\d/\d)', s)
    if m: return m[1] + FR.get(m[2], ' ' + m[2])
    return FR.get(s, s.replace('.', ','))


def size(s): return SIZE.sub(lambda m: '×'.join(num(x) for x in m.groups() if x), s)


def look(p, table):
    p = p.strip().lower()
    if not p: return ''
    if p in table: return table[p]
    m = re.match(r'(\d+|one|two|three|four)\s+(.+)', p)
    if m and 'x' not in m[2][:2]:
        r = look(m[2], table)
        if r: return f'{NUM.get(m[1], m[1])} {r}'
    m = re.match(r'(\d[\d ./]*×[\d×⅓⅔½⅚⅙¾¼,]+)\s*(.*)', p)
    if m:
        if not m[2]: return m[1]
        r = look(m[2], table)
        if r: return f'{r} {m[1]}'
    return None


def words(p):
    """Zusatz ohne „mit“: ganze Phrase oder Kette bekannter Phrasen."""
    t = p.split(); out = []; i = 0
    while i < len(t):
        for j in range(len(t), i, -1):
            r = look(' '.join(t[i:j]), WORDS)
            if r is None and re.fullmatch(r'\d+°', ' '.join(t[i:j])): r = t[i]
            if r: out.append(r); i = j; break
        else: return None
    return ', '.join(out) if len(out) > 1 else ''.join(out)


def translate(name):
    s = size(re.sub(r'\s*\[[^\]]*\]', '', name)).strip()
    extra = re.findall(r'\[([^\]]*)\]', name)
    s = re.sub(r'\s*\(Radar\)|\s*\(Triangle\)', '', s, flags=re.I)
    s = re.sub(r'\(([^)]*)\)', r', \1', s)
    for h in sorted(HEADS, key=len, reverse=True):
        if s == h or re.match(re.escape(h) + r'[ ,]', s): break
    else: return None
    head, rest = HEADS[h], s[len(h):].strip(' ,')
    m = re.match(r'(\d+°)\s+(.*)', rest); deg = ''
    if m: deg, rest = ' ' + m[1], m[2]
    # „Double 45° 1×1 …“ → Maß nach vorn ziehen
    m = re.match(r'([A-Za-z ,°\d]*?[A-Za-z°])[ ,]+(\d[\d,½⅓⅔⅚⅙¾¼]*×\S+)(.*)', rest)
    if m and not re.search(r'\b(with|without|no)\b', m[1], re.I): rest = f'{m[2]} {m[1]}, {m[3].strip(" ,")}'
    m = re.match(r'([\d,½⅓⅔⅚⅙¾¼]+×[\d×,½⅓⅔⅚⅙¾¼]*[\d½⅓⅔⅚⅙¾¼])\s*(.*)', rest); dim = ''
    if m: dim, rest = ' ' + m[1], m[2]
    out = []
    for clause in [c.strip() for c in re.split(r',(?!\d)|\s+-\s+|\s+/\s+', rest) if c.strip(' ,')]:
        parts = re.split(r'\b(with|without)\b', clause)
        if parts[0].strip():
            r = words(parts[0].strip())
            if r is None: return None
            out.append(', ' + r)
        for prep, body in zip(parts[1::2], parts[2::2]):
            bits = []
            for b in re.split(r'\s+and\s+', body.strip()):
                r = look(b, WITH)
                if r is None:
                    q = words(b)
                    # „mit 2 Noppen oben“ usw. ist abgedeckt; Unbekanntes → englisch lassen
                    return None if q is None or True else q
                bits.append(r)
            out.append((' mit ' if prep == 'with' else ' ohne ') + ' und '.join(bits))
    for e in extra:
        r = words(e) if e.lower() not in ('plain', 'radar') else None
        if r: out.append(', ' + r)
    return (head + deg + dim + ''.join(out)).replace(',,', ',').replace(', ,', ',')


def main():
    idx = json.load(open(f'{ROOT}/catalog/index.json'))
    groups = collections.defaultdict(list)
    for p in idx['parts']: groups[p['group']].append(p)
    cats = {c: [] for c, _ in CATS}; missing = []; total = 0
    for g, ps in groups.items():
        ok = []
        for p in sorted(ps, key=lambda p: (p['id'] != g, len(p['id']), p['id'])):
            f = f"{ROOT}/catalog/geo/{p['id']}.json"
            if os.path.exists(f) and json.load(open(f)).get('triCount', 0) > 0: ok.append(p); break
        if not ok: continue
        p = ok[0]; total += 1; de = translate(p['name'])
        if not de: missing.append(p['name'])
        m = SIZE.search(p['name']); extra = len(p['name']) > 34 or 'with' in p['name']
        cats[p['catId']].append((extra, p['w'] * p['d'], p['w'], p['name'],
                                 {'id': p['id'], 'n': p['name'], 'w': p['w'], 'd': p['d'], 't': p['type'], **({'de': de} if de else {})}))
    out = [{'id': c, 'label': l, 'parts': [x[-1] for x in sorted(cats[c], key=lambda x: x[:4])]} for c, l in CATS]
    found = {}; cars = json.load(open(f'{ROOT}/data/cars.json')); EN = {r[0]: r[1] for r in csv.reader(open(f'{ROOT}/data/parts.csv'))}
    for c in out:
        for p in c['parts']:
            if p['id'] in VEHICLE: found[p['id']] = {**p, 'de': VEHICLE[p['id']]}
        c['parts'] = [p for p in c['parts'] if p['id'] not in VEHICLE]
    out.insert(5, {'id': 29, 'label': 'Räder & Fahrzeug', 'parts': [{'id': i, 'n': n, 'w': 1, 'd': 1, 't': 'wheel', 'de': de} for i, de, n in WHEELS]
               + [{'id': i, 'n': EN.get(i, i), 'w': cars[i]['w'], 'd': cars[i]['d'], 't': 'brick', 'de': de} for i, de in CARS.items()] + [found[i] for i in VEHICLE if i in found]})
    for c in out:
        if c['id'] != 29: c['parts'] = [p for p in c['parts'] if p['id'] not in CARS]
    json.dump({'categories': out}, open(f'{ROOT}/data/forms.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{total} Formen, {total - len(missing)} deutsch ({100 * (total - len(missing)) // total} %)')
    if '--missing' in sys.argv: print('\n'.join(missing))


if __name__ == '__main__': main()
