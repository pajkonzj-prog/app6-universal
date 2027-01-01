"""Validate the Esri dev schema and extract code -> source label maps."""
import hashlib
import json
import re
import sys
from pathlib import Path

from lxml import etree as xml

ROOT = Path(sys.argv[1])
SCHEMAS = {
    "base.xsd": "76feb897442201709d664531f32506f2804b890401fc630d086d259cb16d2571",
    "core.xsd": "0048ff02a9a9e3fa026132d2fcc87200e588a6c1bdbacf73a501890bddd1270b",
    "symbolSet.xsd": "0b3d2ec191ece47bcd8bebd3f85f41d63322df0ba43ab0c9701b445e3b040dc7",
}
for name, digest in SCHEMAS.items():
    path = ROOT / "schema" / name
    if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unreviewed schema: {path}")

schema = xml.XMLSchema(xml.parse(str(ROOT / "schema/base.xsd")))


def read(name, tag):
    path = ROOT / "instance" / name
    if not re.fullmatch(r"[A-Za-z0-9_]+\.xml", name) or path.is_symlink():
        raise ValueError(name)
    parser = xml.XMLParser(resolve_entities=False, no_network=True, remove_comments=True)
    doc = xml.parse(str(path), parser)
    if doc.docinfo.doctype:
        raise ValueError(f"DTD in {path}")
    schema.assertValid(doc)
    root = doc.getroot()
    if root.tag != "{http://disa.mil/JointMilSyML.xsd}" + tag:
        raise ValueError(path)
    for node in root.iter("*"):
        node.tag = xml.QName(node).localname
    return root


def code(node, field=None):
    value = node.find((field or node.tag) + "Code")
    if len(value):
        return value.findtext("DigitOne") + value.findtext("DigitTwo")
    return value.text


def put(table, key, node):
    label = node.get("Label") or node.get("Name")
    if not label or not label.strip() or key in table:
        raise ValueError(f"Missing label or duplicate {key}: {table.get(key)} / {label}")
    table[key] = label


def labels(root, path):
    result = {}
    for item in root.findall(path):
        put(result, code(item), item)
    return result


base = read("Base.xml", "Library")
if base.get("Name") != "2525D":
    raise ValueError("Expected 2525D")
data = {
    "versions": labels(base, "Versions/Version"),
    "contexts": labels(base, "Contexts/Context"),
    "identities": labels(base, "StandardIdentities/StandardIdentity"),
    "statuses": labels(base, "Statuses/Status"),
    "hqTaskForceDummy": labels(base, "HQTFDummies/HQTFDummy"),
    "amplifiers": {}, "symbolSets": {}, "entities": {},
    "modifiers1": {}, "modifiers2": {}, "specialSubtypes": {},
}
for group in base.findall("AmplifierGroups/AmplifierGroup"):
    for amp in group.findall("Amplifiers/Amplifier"):
        put(data["amplifiers"], code(group) + code(amp), amp)

# Cyberspace is referenced from several dimensions.
refs = {}
for ref in base.findall(".//SymbolSetRef"):
    name = ref.attrib["Instance"]
    pair = (ref.attrib["ID"], code(ref, "SymbolSet"))
    if refs.setdefault(name, pair) != pair:
        raise ValueError(f"Conflicting references: {name}")
if set(refs) | {"Base.xml"} != {p.name for p in (ROOT / "instance").glob("*.xml")}:
    raise ValueError("Instance files do not match Base.xml")

for name, pair in sorted(refs.items()):
    root = read(name, "SymbolSet")
    ss = code(root)
    if (root.get("ID"), ss) != pair:
        raise ValueError(f"SymbolSetRef mismatch: {name}")
    put(data["symbolSets"], ss, root)
    entities = data["entities"][ss] = {}
    for entity in root.findall("Entities/Entity"):
        first = code(entity)
        put(entities, first, entity)
        for kind in entity.findall("EntityTypes/EntityType"):
            prefix = first + code(kind)
            put(entities, prefix, kind)
            for subtype in kind.findall("EntitySubTypes/EntitySubType"):
                put(entities, prefix + code(subtype), subtype)
    for key, path in [
        ("modifiers1", "SectorOneModifiers/Modifier"),
        ("modifiers2", "SectorTwoModifiers/Modifier"),
        ("specialSubtypes", "SpecialEntitySubTypes/EntitySubType"),
    ]:
        data[key][ss] = labels(root, path)
json.dump(data, sys.stdout, sort_keys=True, ensure_ascii=False)
