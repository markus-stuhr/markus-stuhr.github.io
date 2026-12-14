#!/usr/bin/env python3
"""Sammelt die Klimadaten für markusstuhr.de/earth und schreibt kleine JSON-Dateien.

Aufruf: python3 earth/build.py [Zielordner]   (Standard: earth/data)
Nur Standardbibliothek. Läuft täglich per GitHub Action (.github/workflows/earth-data.yml)
und landet im Branch earth-data. Fällt eine Quelle aus oder liefert Unsinn, bleibt
der letzte gute Stand dieser Quelle stehen.
"""
import csv, io, json, subprocess, sys, time, urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

HIER = Path(__file__).resolve().parent
ZIEL = Path(sys.argv[1]) if len(sys.argv) > 1 else HIER / "data"
IGCC = "https://raw.githubusercontent.com/ClimateIndicator/data/main/data/CDS/csv/"
OWID = "https://ourworldindata.org/grapher/"


def hole(url):
    fehler = None
    for versuch in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "earth-status/1.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read().decode("utf-8-sig")
        except Exception as e:
            fehler = e
            if "TLSV1_ALERT" in str(e):   # altes System-Python auf dem Mac ohne TLS 1.3
                return subprocess.run(["curl", "-sfL", "-m", "90", url], check=True, capture_output=True, text=True).stdout
            time.sleep(4 * (versuch + 1))
    raise fehler


def zeilen(url):
    """CSV ohne Kommentarzeilen als Dicts."""
    text = "\n".join(z for z in hole(url).splitlines() if z.strip() and not z.startswith("#"))
    return list(csv.DictReader(io.StringIO(text), skipinitialspace=True))


def pruefe(wert, unten, oben, name):
    if not (unten <= wert <= oben):
        raise ValueError(f"{name}: {wert} ausserhalb {unten}..{oben}")


def tag_im_jahr(m, d):
    """Tag 0..364, der 29. Februar fällt auf den 28."""
    if m == 2 and d == 29:
        d = 28
    return (date(2001, m, d) - date(2001, 1, 1)).days


# ---------- Quellen ----------

def co2():
    tage = [z for z in (l.split(",") for l in hole(
        "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv").splitlines()) if z[0][:1].isdigit()]
    j, m, d, _, v = tage[-1][:5]
    pruefe(float(v), 400, 520, "CO2")
    stand = date(int(j), int(m), int(d))
    vorjahr = [float(z[4]) for z in tage if abs((date(int(z[0]), int(z[1]), int(z[2])) - stand).days + 365) <= 3]
    monate = [[round(int(z["year"]) + (int(z["month"]) - 0.5) / 12, 3), float(z["average"]), float(z["deseasonalized"])]
              for z in zeilen("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv") if float(z["average"]) > 0]
    return {"stand": stand.isoformat(), "wert": float(v),
            "vorjahr": round(sum(vorjahr) / len(vorjahr), 2) if vorjahr else None, "monate": monate}


def ch4():
    # Zeitreihe: geglätteter Trend (Saison herausgerechnet)
    r = [z for z in zeilen("https://gml.noaa.gov/webdata/ccgg/trends/ch4/ch4_mm_gl.csv")]
    monate = [[round(int(z["year"]) + (int(z["month"]) - 0.5) / 12, 3), float(z["average"]), float(z["trend"])] for z in r]
    pruefe(monate[-1][1], 1800, 2300, "CH4")
    return {"stand": f'{r[-1]["year"]}-{int(r[-1]["month"]):02d}', "wert": monate[-1][1], "monate": monate}


def huelle(werte, jahre):
    """Kleinster, mittlerer, grösster Wert je Kalendertag über die angegebenen Jahre."""
    out = []
    for t in range(365):
        v = [werte[j][t] for j in jahre if j in werte and werte[j][t] is not None]
        out.append([round(min(v), 3), round(sum(v) / len(v), 3), round(max(v), 3)] if v else None)
    return out


def temperatur():
    werte, letzte = {}, None
    for z in zeilen("https://sites.ecmwf.int/data/climatepulse/data/series/era5_daily_series_2t_global.csv"):
        j, m, d = map(int, z["date"].split("-"))
        werte.setdefault(j, [None] * 365)[tag_im_jahr(m, d)] = float(z["2t"])
        letzte = z
    pruefe(float(letzte["2t"]), 10, 20, "Temperatur")
    jahr = int(letzte["date"][:4])
    return {"stand": letzte["date"], "wert": float(letzte["2t"]), "abweichung": float(letzte["ano_91-20"]),
            "vorlaeufig": letzte["status"].strip() != "FINAL", "von": min(werte), "bis": jahr - 2,
            "huelle": huelle(werte, range(min(werte), jahr - 1)),
            "jahre": {str(j): werte[j] for j in (jahr - 1, jahr)}}


def eis():
    werte, letzte = {}, None
    for z in zeilen("https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv"):
        if not z["Year"].strip().isdigit():
            continue
        j, m, d, v = int(z["Year"]), int(z["Month"]), int(z["Day"]), float(z["Extent"])
        werte.setdefault(j, [None] * 365)[tag_im_jahr(m, d)] = v
        letzte = (date(j, m, d), v)
    pruefe(letzte[1], 1, 18, "Meereis")
    jahr = letzte[0].year
    norm = huelle(werte, range(1981, 2011))
    mittel = norm[tag_im_jahr(letzte[0].month, letzte[0].day)][1]
    return {"stand": letzte[0].isoformat(), "wert": letzte[1], "mittel": mittel, "huelle": norm,
            "jahre": {str(j): werte[j] for j in sorted({2012, jahr - 1, jahr})}}


def emissionen():
    r = [z for z in zeilen(IGCC + "ghg-emissions_global_igcc-assessment_synthesis_annual-mean-timeseries_IGCC-2025a.csv")
         if z["accounting_method"] == "WGIII" and all(z[k] for k in ("F_gases", "N2O", "CH4", "CO2_LULUCF", "CO2_FFI"))]
    reihe = [[int(float(z["time"])), round(sum(float(z[k]) for k in ("F_gases", "N2O", "CH4", "CO2_LULUCF", "CO2_FFI")), 2)]
             for z in r if float(z["time"]) >= 1970]
    pruefe(reihe[-1][1], 40, 75, "Emissionen")
    return {"stand": str(reihe[-1][0]), "reihe": reihe}


def erwaermung():
    reihe = [[int(float(z["time"])), float(z["gmst_anomaly"])]
             for z in zeilen(IGCC + "temperature-observed_global_igcc-assessment_synthesis_annual-mean-timeseries_IGCC-2025a.csv")]
    mensch = [[int(float(z["timebound_lower"])), round(float(z["Multi-method mean"]), 3)] for z in zeilen(
        "https://raw.githubusercontent.com/ClimateIndicator/data/main/data/base/anthropogenic_warming/multi_method_timeseries.csv")]
    pruefe(reihe[-1][1], 0.8, 2.5, "Erwärmung")
    return {"stand": str(reihe[-1][0]), "gemessen": reihe, "mensch": mensch}


def vorlaeufig():
    """Jahre, die in der IGCC-Reihe noch fehlen, aus den NASA-Monatswerten (GISTEMP).

    GISTEMP zählt ab 1951-1980. Umgerechnet wird mit dem mittleren Abstand zur IGCC-Reihe
    in den letzten zehn gemeinsamen Jahren, jeweils über dieselben Monate."""
    igcc = dict(erwaermung()["gemessen"])
    text = hole("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv")
    nasa = {}
    for z in csv.reader(text.splitlines()[1:]):
        if z and z[0].isdigit():
            nasa[int(z[0])] = [float(v) if "*" not in v else None for v in z[1:13]]
    letztes, jahre = max(igcc), []
    for j in sorted(x for x in nasa if x > letztes):
        n = next((i for i, v in enumerate(nasa[j]) if v is None), 12)   # Monate ab Januar ohne Lücke
        if n < 3:
            continue
        mittel = lambda x: sum(nasa[x][:n]) / n
        basis = [igcc[x] - mittel(x) for x in range(letztes - 9, letztes + 1)]
        abstand = sum(basis) / len(basis)
        streuung = max(abs(b - abstand) for b in basis)
        wert = round(mittel(j) + abstand, 2)
        pruefe(wert, 0.8, 2.5, "Erwärmung vorläufig")
        print(f"        {j}: {n} Monate, NASA {mittel(j):.3f} + {abstand:.3f} = {wert} (max. Abweichung {streuung:.3f})")
        jahre.append([j, wert, n])
    return {"stand": f"{jahre[-1][0]}-{jahre[-1][2]:02d}" if jahre else str(letztes), "jahre": jahre}


def wende():
    def welt(slug, spalte, ab):
        return [[int(z["Year"]), round(float(z[spalte]), 1)] for z in zeilen(OWID + slug + ".csv")
                if z["Entity"] == "World" and z.get(spalte) and int(z["Year"]) >= ab]
    strom = welt("share-electricity-low-carbon", "Low-carbon", 2000)
    auto = welt("electric-car-sales-share", "Share of new cars that are electric", 2010)
    pruefe(strom[-1][1], 30, 100, "Strom"); pruefe(auto[-1][1], 10, 100, "E-Autos")
    return {"stand": str(min(strom[-1][0], auto[-1][0])), "strom": strom, "auto": auto}


def laender():
    felder = {}
    for z in zeilen("https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv"):
        if len(z["iso_code"]) != 3 or not z["co2"] or int(z["year"]) < 1990:
            continue
        l = felder.setdefault(z["iso_code"], {"name": z["country"], "ab": int(z["year"]), "co2": []})
        l["co2"].append(round(float(z["co2"]), 2))
        l["jahr"] = int(z["year"])
        l["kopf"] = round(float(z["co2_per_capita"] or 0), 2)
        l["summe"] = round(float(z["cumulative_co2"] or 0))
        l["anteil"] = round(float(z["share_global_co2"] or 0), 2)
    jahr = max(l["jahr"] for l in felder.values())
    felder = {k: l for k, l in felder.items() if l["jahr"] == jahr}
    pruefe(len(felder), 180, 240, "Anzahl Länder")
    for z in zeilen(OWID + "share-electricity-renewables.csv"):
        if z["Code"] in felder and z.get("Renewables"):
            felder[z["Code"]]["strom"] = [int(z["Year"]), round(float(z["Renewables"]), 1)]
    return {"stand": str(jahr), "laender": felder}


# ---------- Schreiben ----------

def schreibe(datei, quellen):
    pfad = ZIEL / datei
    alt = {}
    for p in (pfad, HIER / "data" / datei):
        if p.exists():
            alt = json.loads(p.read_text())
            break
    neu, fehler = {}, []
    for name, funktion in quellen.items():
        try:
            neu[name] = funktion()
            print(f"ok      {name:12} Stand {neu[name]['stand']}")
        except Exception as e:
            fehler.append(name)
            print(f"::warning::{name}: {type(e).__name__}: {e}")
            if name in alt:
                neu[name] = alt[name]
    neu["abruf"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    neu["ausgefallen"] = fehler
    ZIEL.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(neu, ensure_ascii=False, separators=(",", ":"), allow_nan=False))
    print(f"        {pfad} {pfad.stat().st_size // 1024} KB")
    return fehler


if __name__ == "__main__":
    f = schreibe("live.json", {"co2": co2, "ch4": ch4, "temperatur": temperatur, "eis": eis,
                               "emissionen": emissionen, "erwaermung": erwaermung,
                               "vorlaeufig": vorlaeufig, "wende": wende})
    f += schreibe("laender.json", {"emittenten": laender})
    # Nur wenn fast alles ausfällt, soll die Action rot werden
    sys.exit(1 if len(f) >= 4 else 0)
