"""Generate exact SIDC to CoT matches from local JMSML and CoTtypes.xml. See docs/SZTAB-EXPORT.md."""
import json
import re
import sys
import xml.etree.ElementTree as xml
from collections import defaultdict
from pathlib import Path


def code(node):
    return ''.join(digit.text for digit in node.find(node.tag + 'Code'))


def lookup(parent, path, key):
    if key is None:
        return '00'
    return code(parent.find(f"{path}[@ID='{key}']"))


def matches(root):
    # A legacy function may have several numeric counterparts and vice versa.
    # Require exact entity hierarchy and both modifier sectors.
    for symbol in root.findall('.//LegacySymbol'):
        match = re.fullmatch(r'S\*([A-Z])P([A-Z0-9]+)-*\*{5}', symbol.get('Label', ''))
        if not match or not symbol.get('EntityID') or symbol.find('LegacyEntity') is not None:
            continue
        function = symbol.findtext("LegacyFunctionCode[@Name='2525C']", '').rstrip('-')
        if function != match[2]:
            continue
        parent = root
        key = code(root)
        for tag in ('Entity', 'EntityType', 'EntitySubType'):
            ident = symbol.get(tag + 'ID')
            if not ident:
                key += '00'
                continue
            parent = parent.find(f"./*/{tag}[@ID='{ident}']")
            if parent is None:
                break
            key += code(parent)
        if parent is None:
            continue
        for sector in ('One', 'Two'):
            key += lookup(root, f'Sector{sector}Modifiers/Modifier', symbol.get(f'Modifier{sector}ID'))
        yield key, '-'.join(match[1] + function)


source, catalog = sys.argv[1:]
known = {node.get('cot') for node in xml.parse(catalog).iter('cot')}
types = defaultdict(set)
for path in sorted((Path(source) / 'instance').glob('*.xml')):
    root = xml.parse(path).getroot()
    if root.get('Geometry') != 'POINT':
        continue
    for node in root.iter():
        node.tag = node.tag.split('}')[-1]
    for key, suffix in matches(root):
        types[key].add(suffix)

result = {key: suffix for key, values in types.items() if len(values) == 1
          for suffix in values if 'a-.-' + suffix in known}
if result.get('101211020000') != 'G-U-C-I-Z':
    raise ValueError('Missing reference mapping')
print(json.dumps(result, sort_keys=True, indent=2))
