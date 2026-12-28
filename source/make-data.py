"""Makes data.js from the two tables: python source/make-data.py   (needs colour-science and scipy)
Munsell notation becomes CIE Lab (for comparing colours) and sRGB (for the screen), through the Munsell renotation data."""
import json, os, warnings
warnings.filterwarnings('ignore')
import numpy as np, colour
here = os.path.dirname(os.path.abspath(__file__))
def rows(name):
    with open(f'{here}/{name}', encoding='utf8') as f:
        return [l.rstrip('\n').split('|') for l in f if l.strip() and not l.startswith('#')]
C, D65 = colour.CCS_ILLUMINANTS['CIE 1931 2 Degree Standard Observer']['C'], colour.CCS_ILLUMINANTS['CIE 1931 2 Degree Standard Observer']['D65']
def convert(m):
    xyz_c = colour.xyY_to_XYZ(colour.munsell_colour_to_xyY('N1' if m == 'N 1' else m))
    xyz = colour.chromatic_adaptation(xyz_c, colour.xy_to_XYZ(C), colour.xy_to_XYZ(D65))
    lab = [round(float(v), 1) for v in colour.XYZ_to_Lab(xyz, D65)]
    rgb = colour.XYZ_to_sRGB(xyz, D65)
    out = bool(np.any(rgb < -0.02) or np.any(rgb > 1.02))
    return lab, '#' + ''.join(f'{round(float(v) * 255):02x}' for v in np.clip(rgb, 0, 1)), out
colours, results, clipped = {}, {}, []
for r in rows('nij-table1.txt'):
    reagent, name, text, m = r[:4]
    if m not in colours:
        lab, rgb, out = convert(m)
        colours[m] = {'lab': lab, 'hex': rgb}
        if out: clipped.append(m)
    x = results.setdefault(name.rstrip('*'), {}).setdefault(reagent, {'colours': []})
    if name.endswith('*'): x['kit'] = True
    x['colours'].append({'name': text, 'munsell': m, **({'phase': int(r[4])} if len(r) > 4 else {})})
specific = {n: p for n, p in rows('nij-table3.txt')}
print(len(colours), 'colours; outside sRGB, so shown a little duller:', ', '.join(clipped))
with open(f'{here}/../data.js', 'w', encoding='utf8') as f:
    f.write("'use strict';\n// Made by source/make-data.py from NIJ Standard-0604.01 (2000), tables 1 and 3. Don't edit by hand.\nglobalThis.Data = {\ncolours: {\n")
    f.writelines(f' {json.dumps(k)}: {json.dumps(v)},\n' for k, v in colours.items())
    f.write('},\nresults: {\n')
    f.writelines(f' {json.dumps(k)}: {json.dumps(v)},\n' for k, v in results.items())
    f.write('},\n// Table 3: + a colour appears, - no colour, for A.1 to A.12\nspecific: {\n')
    f.writelines(f' {json.dumps(k)}: {json.dumps(v)},\n' for k, v in specific.items())
    f.write('},\n};\n')
