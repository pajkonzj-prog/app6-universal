# Referencja struktury kodu SIDC (JMSML 2525D)

[Audyt wydań](STANDARDS.md) opisuje zakres potwierdzony w aplikacji. Etykiety poniżej pochodzą z `src/data/symbols-master.json`.

Kod 20-cyfrowy (indeksowanie 1-based, w kodzie JS/TS używaj `slice(start-1, end)`):

| Pozycje | Długość | Nazwa pola | Przykładowe wartości |
| :--- | :---: | :--- | :--- |
| **1–2** | 2 | **Version** | `10` = Base |
| **3** | 1 | **Context** | `0` = Reality, `1` = Exercise, `2` = Simulation |
| **4** | 1 | **Standard Identity** | `0` = Pending, `1` = Unknown, `2` = Assumed Friend, `3` = Friend, `4` = Neutral, `5` = Suspect/Joker, `6` = Hostile/Faker |
| **5–6** | 2 | **Symbol Set** | `01` = Air, `05` = Space, `10` = Land Units, `11` = Land Civilian, `15` = Land Equipment, `20` = Land Installation, `25` = Control Measure, `30` = Sea Surface, `35` = Sea Subsurface |
| **7** | 1 | **Status** | `0` = Present, `1` = Planned/Anticipated/Suspect, `2` = Present/Fully Capable, `3` = Present/Damaged, `4` = Present/Destroyed, `5` = Present/Full to Capacity |
| **8** | 1 | **HQ / Task Force / Dummy** | `0` = Unknown, `1` = Feint/Dummy, `2` = Headquarters, `3` = Feint/Dummy Headquarters, `4` = Task Force, `5` = Feint/Dummy Task Force, `6` = Task Force Headquarters, `7` = Feint/Dummy Task Force Headquarters |
| **9–10** | 2 | **Amplifier / Echelon / Mobility** | `00` = Unknown, `11` = Team/Crew, `12` = Squad, `13` = Section, `14` = Platoon/Detachment, `15` = Company/Battery/Troop, `16` = Battalion/Squadron, `17` = Regiment/Group, `18` = Brigade, `21` = Division |
| **11–12** | 2 | **Entity** | Główna kategoria w ramach Symbol Set (np. `12` = Movement and Maneuver w Land Units) |
| **13–14** | 2 | **Entity Type** | Typ szczegółowy (np. `11` = Infantry) |
| **15–16** | 2 | **Entity Subtype** | Podtyp (np. `02` = Armored/Mechanized/Tracked) |
| **17–18** | 2 | **Modifier 1 (Sector 1)** | Górny modyfikator w ramce (zależny od Symbol Set) |
| **19–20** | 2 | **Modifier 2 (Sector 2)** | Dolny modyfikator w ramce (zależny od Symbol Set) |

## Przykład rozbicia
Kod: `10031000141211020000`
- `10` – Base (JMSML 2525D)
- `0` – Reality
- `3` – Friend (Własne)
- `10` – Land Units (Jednostka lądowa)
- `0` – Present (Obecna)
- `0` – Unknown (HQ/TF/Dummy)
- `14` – Platoon/Detachment
- `121102` – Movement and Maneuver -> Infantry -> Armored/Mechanized/Tracked (Piechota zmechanizowana)
- `00` / `00` – Unspecified / Unspecified

## APP-6(E) i MIL-STD-2525E

Bieżący import nie dostarcza schematu dla tych wydań. Przypisanie numeru wersji, zgodność pól i interpretacja pozycji 21–30 pozostają niezweryfikowane. Parser odrzuca ciągi 30-cyfrowe.

## Konwerter MIL-STD-2525C ↔ MIL-STD-2525D

W dekoderze rozwiń „Konwerter SIDC”. Panel początkowo śledzi kod z dekodera.
Wpisanie własnego kodu odłącza pole do czasu wybrania „Pobierz z dekodera”.
Tylko „Użyj w dekoderze” przenosi wynik D do edytora. Napisy pozostają bez zmian.
Przykład z sekcji powyżej daje `SFGPUCIZ---D---` ↔ `10031000141211020000`.

Zakres obejmuje 250 funkcji jednostek lądowych, 13 kombinacji kontekstu i przynależności,
statusy P/A, 8 wartości HQ/TF/Dummy i 15 wartości szczebla z pustą włącznie.
Konwerter porównuje cały obiekt z oboma modyfikatorami. Odrzuca niepustą końcówkę,
wieloznaczności, symbole wycofane i kody spoza zakresu. Nie potwierdza zgodności
z APP-6 ani równoważności graficznej wszystkich wariantów. Dla Joker (J) milsymbol
3.0.7 zmienia wzór kreskowania ramki, więc wyłączono oba kierunki tej konwersji.

Źródłem jest [Esri JMSML 094e764](https://github.com/Esri/joint-military-symbology-xml/tree/094e7647f0bdd001e42fd2a73ba802c995af20aa).
Układ 15 znaków według `source/JointMilitarySymbologyLibraryCS/symbol.cs` i pól
`Legacy*` w `instance/Base.xml` oraz `instance/Land_Unit.xml` obejmuje kolejno
schemat S, przynależność, wymiar G, status, funkcję (5–10), HQ/TF/Dummy (11),
szczebel (12) i puste pozycje 13–15. Dla pozycji 11 używamy tabeli LegacyHQTFDummyCode
i reguł odczytu milsymbol, ponieważ zapis w metodzie Esri _BuildLegacySIDC
może zastąpić wskaźnik dowództwa znakiem grupy amplifikatora.

[Generator](../scripts/legacy-units.py) porównuje XML z wierszami S*GPU tabeli
`samples/legacy_support/LegacyMappingTableCtoD.csv`. Wymaga pojedynczej pary,
wyniku pass, zgodności powrotnej i identycznej ścieżki liczbowej w obu źródłach.
Pomija m.in. wpisy z LegacyEntity, nadpisaniami pól i wieloma funkcjami.
[Wygenerowane dane](../src/data/legacy-units.json) są przekształceniem danych Esri
na [licencji Apache-2.0](../src/data/JMSML-LICENSE.txt). Regeneracja z pełnej,
czystej kopii podanej rewizji wymaga Pythona 3. Aplikacja używa lokalnego modułu
ładowanego przy otwarciu panelu i buforowanego przez Service Worker.

```sh
python3 scripts/legacy-units.py ../jmsml > /tmp/legacy-units.json
diff -u src/data/legacy-units.json /tmp/legacy-units.json
npm test
```
