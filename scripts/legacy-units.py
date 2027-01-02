"""Generate reversible MIL-STD-2525C/D land unit mappings. See docs/SIDC_REFERENCE.md."""
import csv
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as xml
from collections import Counter
from pathlib import Path


def document(name):
    root = xml.parse(source / 'instance' / name).getroot()
    for node in root.iter():
        node.tag = node.tag.split('}')[-1]
    return root


def code(node):
    return ''.join(text.strip() for text in node.find(node.tag + 'Code').itertext())


def path(symbol):
    parent = units
    result = ''
    for tag in ('Entity', 'EntityType', 'EntitySubType'):
        ident = symbol.get(tag + 'ID')
        if ident:
            parent = parent.find(f"./*/{tag}[@ID='{ident}']")
            if parent is None and tag == 'EntitySubType':
                parent = units.find(f"SpecialEntitySubTypes/EntitySubType[@ID='{ident}']")
            result += code(parent)
        else:
            result += '00'
    for sector in ('One', 'Two'):
        ident = symbol.get(f'Modifier{sector}ID')
        result += code(units.find(f"Sector{sector}Modifiers/Modifier[@ID='{ident}']")) if ident else '00'
    return result


def functions():
    # Count alternatives before filtering retired, noncanonical and lossy rows.
    with (source / 'samples/legacy_support/LegacyMappingTableCtoD.csv').open(encoding='latin1') as stream:
        rows = [r for r in csv.reader(stream) if r[0].startswith('S*GPU')]
    forward = Counter(r[0] for r in rows)
    reverse = Counter(tuple(r[2:6]) for r in rows)
    passed = {r[0]: ''.join(r[3:6]) for r in rows
              if r[2] == code(units) and r[-1] == 'pass' and r[1] == r[-2]
              and forward[r[0]] == reverse[tuple(r[2:6])] == 1}
    result = {}
    for symbol in units.findall('LegacySymbols/LegacySymbol'):
        label = symbol.get('Label', '')
        if label[:10] not in passed or symbol.get('IsDuplicate') == 'true' or symbol.find('LegacyEntity') is not None:
            continue
        legacy = symbol.findall("LegacyFunctionCode[@Name='2525C']")
        if len(legacy) != 1 or len(legacy[0].attrib) != 1:
            continue
        key = legacy[0].text
        if not re.fullmatch('U[A-Z0-9-]{5}', key) or label != f'S*GP{key}*****':
            continue
        value = path(symbol)
        if value == passed[label[:10]]:
            result[key] = value
    return result


source = Path(sys.argv[1])
sha = subprocess.check_output(['git', '-C', source, 'rev-parse', 'HEAD'], text=True).strip()
base = document('Base.xml')
units = document('Land_Unit.xml')
affiliation = {}
for item in base.findall("Affiliations/Affiliation[@DimensionID='LAND_UNIT']"):
    letter = item.findtext("LegacyStandardIdentityCode[@Name='2525C'][@FirstFunctionLetter='U']")
    # milsymbol 3.0.7 changes the Joker frame dash pattern between C and D.
    if letter and letter != 'J':
        affiliation[letter] = ''.join(code(base.find(f".//{tag}[@ID='{item.get(tag + 'ID')}']"))
                                      for tag in ('Context', 'StandardIdentity'))
echelon = {}
for group in base.findall('AmplifierGroups/AmplifierGroup'):
    if group.get('Name') in ('NA', 'ECHELON_BDE_BELOW', 'ECHELON_DIV_ABOVE'):
        for amp in group.findall('Amplifiers/Amplifier'):
            letter = amp.findtext("LegacyModifierCode[@Name='2525C']")
            if letter:
                echelon[letter] = code(group) + code(amp)
hq = {node.text: code(item) for item in base.findall('HQTFDummies/HQTFDummy')
      for node in item.findall("LegacyHQTFDummyCode[@Name='2525C']")
      if node.get('CodingSchemeLetter') == 'S' or node.text == '-'}
status = {item.findtext('LegacyStatusCode'): code(item) for item in base.findall('Statuses/Status')
          if item.get('Name') in ('PRESENT', 'PLANNED')}
tables = dict(affiliation=affiliation, status=status, hq=hq, echelon=echelon, functions=functions())
for name, table in tables.items():
    if not table or len(table) != len(set(table.values())):
        raise ValueError(name)
print(json.dumps(dict(sha=sha, version=code(base.find("Versions/Version[@Name='Base']")),
                      symbolSet=code(units), **tables), indent=2, sort_keys=True))
