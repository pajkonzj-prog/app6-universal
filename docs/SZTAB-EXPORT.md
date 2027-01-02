# Eksport mapy ze Sztabu

Po instalacji PWA wszystkie formaty działają lokalnie. Worker PWA zapisuje także moduł PDF w pamięci podręcznej. Aplikacja ładuje go przy pierwszym eksporcie PDF. Automatyczna aktualizacja PWA działa jak dotychczas.

Wybierz **Sztab → Eksport mapy**. Eksport obejmuje zatwierdzone obiekty widocznych warstw o kryciu większym od zera, także zablokowanych. Przed eksportem zapisz zmiany obiektu, zakończ rysowanie i zatwierdź kalibrację. Przycisk **Eksportuj projekt** nadal zapisuje edytowalny plik JSON ze wszystkimi warstwami.

| Plik | Zawartość |
| --- | --- |
| JPG | Cały obraz w rozmiarze źródłowym na białym tle, z ikonami, liniami, obszarami i opisami. Zachowuje kolejność i krycie warstw. Bez powiększenia, uchwytów i filtra nocnego. |
| PDF | Jedna strona A4. Ten sam obraz JPG wyśrodkowany bez przycinania. Orientacja zależy od proporcji mapy. |
| CoT ZIP | ATAK Data Package v2. Jeden plik XML na obiekt. Każdy eksport tworzy nowe UID. Powtórny import kolejnego eksportu może powielić obiekty. |
| KMZ | KML 2.2 z geometriami Point, LineString i Polygon. Lokalne PNG zachowują wygląd znaków punktowych i ich tekst. SIDC w ExtendedData. |

Do ATAK potrzebny jest przynajmniej jeden widoczny obiekt i zapisana kalibracja (G). Archiwa zawierają współrzędne oraz oznaczenia obiektów. Pomijają podkład i punkty kalibracyjne. Przed przekazaniem pliku sprawdź jego zawartość. Archiwa są jawne.

Dla obu archiwów źródłem są oryginalne piksele i funkcja `calibrate().toPosition`. Współrzędne WGS84 są zapisywane z maksymalnie dziewięcioma miejscami po przecinku. Dokładność zależy od mapy i kalibracji. Przekroczenie zakresu blokuje oba archiwa. KML używa kolejności długość, szerokość i domyka pierścień zewnętrzny przeciwnie do ruchu wskazówek zegara. CoT zapisuje szerokość, długość. Dla linii i obszaru zachowujemy wierzchołki źródłowe. Ozdobniki i etykiety mil-sym-ts pozostają w JPG i PDF.

## Mapowanie SIDC do CoT

1. Dla punktów parser SIDC dopuszcza do konwersji wersję 10, kontekst 0 i status 0. Tabela przynależności dla rzeczywistości pochodzi z [Base.xml](https://github.com/Esri/joint-military-symbology-xml/blob/094e7647f0bdd001e42fd2a73ba802c995af20aa/instance/Base.xml). Cyfrom 0–6 odpowiadają kolejno `p, u, a, f, n, s, h`.
2. Klucz w `src/data/cot-types.json` łączy zestaw, obiekt, typ, podtyp i oba modyfikatory. Generator łączy identyfikatory hierarchii JMSML z LegacySymbol dla 2525C. Dopuszcza jednoznaczny kod funkcji zgodny z etykietą i obecny w katalogu CoT. Pomija oddzielne LegacyEntity i nieobsługiwane podtypy specjalne. Tabela zawiera 377 kluczy w zestawach 01, 02, 10, 15, 30, 35, 36.
3. Wynik ma postać `a-{przynależność}-{sufiks}`. Przykład z [SIDC_REFERENCE.md](SIDC_REFERENCE.md) dla `10031000141211020000` daje klucz `101211020000`, funkcję `UCIZ--` i typ `a-f-G-U-C-I-Z`. HQ/TF i szczebel nie zmieniają typu. Pełny SIDC pozostaje w remarks. Brak dopasowania blokuje cały ZIP i pokazuje listę SIDC. KMZ pozostaje dostępny.
4. Linie i obszary z katalogu zestawu 25 używają typu rysunku ATAK `u-d-f`. Pierwszy wierzchołek jest punktem zdarzenia. Kolejne elementy link zawierają wszystkie wierzchołki, z powtórzeniem pierwszego na końcu tylko dla obszaru. SIDC grafiki zostaje w remarks.
5. Plik `MANIFEST/manifest.xml` wskazuje `<uid>/<uid>.cot`. UID są losowe i niezależne od nazw oraz identyfikatorów w projekcie. Zdarzenia CoT 2.0 mają czas utworzenia i startu równy chwili eksportu oraz stale po 24 godzinach. Wartość 9999999 oznacza nieznaną wysokość lub dokładność.

## Odtwarzanie tabeli i test

Źródła to [Esri JMSML](JMSML.md) (Copyright 2014 Esri, Apache-2.0, przekształcenie XML w JSON) i [CoTtypes.xml](https://github.com/Esri/defense-solutions-proofs-of-concept/blob/950cdf4d433851fa4f3dbccd5bff5de13f332e70/geoevent-components/solutions-geoevent/adapters/cot-adapter/src/main/resources/CoTTypes/CoTtypes.xml) (MITRE, katalog do weryfikacji kodów). Implementacja odniesienia ATAK-CIV obejmuje [format pakietu](https://github.com/deptofdefense/AndroidTacticalAssaultKit-CIV/tree/889eee292c43d3d2eafdd1f2fbf378ad5cd89ecc/atak/ATAK/app/src/main/java/com/atakmap/android/missionpackage/file) i [zapis wierzchołków](https://github.com/deptofdefense/AndroidTacticalAssaultKit-CIV/blob/889eee292c43d3d2eafdd1f2fbf378ad5cd89ecc/atak/ATAK/app/src/main/java/com/atakmap/android/editableShapes/EditablePolyline.java).

Uruchom w katalogu repozytorium z lokalnym checkoutem JMSML jak w [JMSML.md](JMSML.md) i wskazanym plikiem CoTtypes.xml.

```sh
python3 scripts/cot-types.py ../jmsml ../CoTtypes.xml > /tmp/cot-types.json
diff -u src/data/cot-types.json /tmp/cot-types.json
npm test -- src/export/sztab.test.ts
```

Test ręczny po instalacji PWA i odświeżeniu offline obejmuje eksport JPG i PDF z mapą, punktem, linią i obszarem przed kalibracją. Po kalibracji sprawdź oba archiwa na mapie kontrolnej, również po ukryciu warstwy. W docelowej wersji ATAK porównaj położenie, wygląd i liczbę obiektów po imporcie każdego formatu osobno.
