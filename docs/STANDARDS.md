# Audyt obsługi standardów (#23)

Stan aplikacji [4fc1a7e](https://github.com/pajkonzj-prog/app6-universal/tree/4fc1a7e0b5f34c159a11c24c6c34150abfec07f7). Aplikacja dekoduje pola z katalogu JMSML 2525D i renderuje część znaków punktowych. Pełna zgodność z którymkolwiek z czterech wydań pozostaje niezweryfikowana.

| Wydanie | Źródło i dane | Parser aplikacji | Renderer aplikacji | Czego brakuje do weryfikacji |
| --- | --- | --- | --- | --- |
| MIL-STD-2525D | Base.xml, biblioteka 2525D, wersja 10 (Base). Jedyny katalog w imporcie. | 20 cyfr, 12 pól. Test przykładu sprawdza etykiety w bazie. | Potwierdzony przykład SVG w kolorze i monochromie. | Porównanie całego katalogu i wyglądu znaków z publikacją normatywną. |
| APP-6(D) | README Esri deklaruje zakres. Brak osobnego mapowania w imporcie. | Rozdziela 20 cyfr bez rozpoznawania normy. Brak niezależnej walidacji APP. | Brak wyboru APP w wywołaniu biblioteki i odrębnego wzorca APP. | Porównanie kodów, znaczeń i grafiki z materiałem referencyjnym APP-6(D). |
| APP-6(E) | Brak katalogu w badanej rewizji importu. | 30 cyfr odrzucone. Reguły wydania niezweryfikowane. | Przy 30 cyfrach biblioteka nie jest wywoływana. | Źródło APP-6(E), schemat pól i przykłady z oczekiwanym obrazem. |
| MIL-STD-2525E | Brak tabel tego wydania w danych aplikacji. | 30 cyfr odrzucone. Brak walidacji semantyki E. | Brak testu wzorca 2525E. Wejście 30-cyfrowe zatrzymuje parser. | Źródło 2525E, definicje wersji, przypadki zgodności i różnic względem D. |

## Dowody i ograniczenia

- Esri JMSML, rewizja z 2024-09-19, [README](https://github.com/Esri/joint-military-symbology-xml/blob/094e7647f0bdd001e42fd2a73ba802c995af20aa/README.md) i [Base.xml](https://github.com/Esri/joint-military-symbology-xml/blob/094e7647f0bdd001e42fd2a73ba802c995af20aa/instance/Base.xml). [Importer](../scripts/parse-jmsml.mjs) wymaga dokładnie jednego standardu MIL-STD-2525D. [Historia inspekcji XML i XSD](JMSML.md).
- [Baza](../src/data/symbols-master.json) obejmuje 24 zestawy, 2083 klucze encji łącznie z kategoriami, 479 i 149 kluczy modyfikatorów oraz osobno 4 podtypy specjalne. [Dekoder](../src/ui/fieldDescriptions.ts) dobiera źródło według wersji i metadanych. Samo rozpoznanie wersji 10 nie potwierdza APP-6(D).
- [Parser](../src/core/sidcParser.ts) sprawdza typ, długość i cyfry ASCII. [Wrapper](../src/render/milsymbolRenderer.ts) wymaga poprawnej struktury, isValid() i niepustego SVG. [Lockfile](../package-lock.json) wskazuje milsymbol 3.0.7. Wnioski dotyczą integracji w aplikacji. Możliwości innych konfiguracji biblioteki pozostają niezweryfikowane.
- [Próba z PR #26](https://github.com/pajkonzj-prog/app6-universal/pull/26) dała SVG dla 1320 z 2083 kluczy encji. [Metoda](COVERAGE.md) bada jedną konfigurację, obejmuje kategorie i pomija ocenę wyglądu oraz grafikę wielopunktową. Wyniku nie można interpretować jako procentu zgodności z normą.

## Powtarzalne przypadki kontrolne

Po instalacji przez `npm ci` na Node.js 24 uruchom `npm test`, `npm run build` i opcjonalnie `npm run --silent report:coverage > coverage.json`.

| Wejście | Oczekiwany wynik | Test |
| --- | --- | --- |
| [Przykład 10031000141211020000](SIDC_REFERENCE.md) | 12 pól, Base, Land Units, Infantry, Armored/Mechanized/Tracked, kolorowy SVG i wariant do druku | [pola](../src/core/sidcParser.test.ts), [JMSML](../src/core/jmsml.test.ts), [SVG](../src/render/milsymbolRenderer.test.ts) |
| 30 zer jako próba długości | SIDC_LENGTH przed interpretacją pól. Próba nie zakłada poprawności kodu E. | [parser](../src/core/sidcParser.test.ts) |
| 20 dziewiątek jako próba negatywna | Format przechodzi kontrolę struktury, renderer zwraca null | [SVG](../src/render/milsymbolRenderer.test.ts) |
| Brak żądanego standardu lub sprzeczne źródła | Brak opisu z obcego katalogu, odrzucenie niejednoznacznego źródła | [dobór źródeł](../src/ui/fieldDescriptions.test.ts) |

## Grafika wielopunktowa – próba zgodności zestawu 25

Po `npm ci` na Node.js 24 uruchom `npm run --silent report:multipoint > multipoint.json`.
[Skrypt](../scripts/report-multipoint.mjs) porównuje klucze Control Measure z MSLookup
w `@armyc2.c5isr.renderer/mil-sym-ts-web` 2.11.3. Używa kontekstu, przynależności,
statusu i HQ z [przykładu SIDC](SIDC_REFERENCE.md), zerowego amplifikatora
i pustych sektorów modyfikatorów. Wymaga zgodności wersji, zestawu i pełnej encji.
Stałe Version_APP6D i Version_2525D biblioteki mają tę samą wartość 10.
Dopasowanie liczbowe nie rozstrzyga zgodności doktrynalnej ani wyglądu znaku.

Dla rewizji JMSML 094e7647 z 603 kluczy (w tym kategorii) biblioteka klasyfikuje
112 jako linie, 156 jako obszary i 309 jako punkty. Pozostałe 26 ma w raporcie
`geometry: null`. Pole `minPoints` pochodzi z metadanych. Dla 27 obszarów
wynosi 1, więc przed budową edytora trzeba sprawdzić także wymagane parametry
kształtu. Po zmianie danych porównaj wiersze raportu przed aktualizacją testu.

[Test renderowania](../scripts/report-multipoint.test.ts) obejmuje tylko granicę
(klucz JMSML 1101). RenderSymbol2D zwraca linię GeoJSON MultiLineString
z trzema zadanymi wierzchołkami. Osobne testy edytora obejmują także pozycje z katalogu poniżej.


## Edytor na siatce umownej

[Edytor](../src/ui/DrawingEditor.tsx) utrzymuje jeden szkic linii i jeden obszaru.
Zmiana rodzaju znaku zachowuje punkty w obrębie danego trybu. [Katalog](../src/core/drawingCatalog.ts)
obejmuje wpisy JMSML z zestawu 25, przy tych samych ustawieniach SIDC co raport.

| Tryb | Klucze encji | Liczba punktów |
| --- | --- | --- |
| Linia | 1101, 1102, 1403, 1407, 1409, 1410, 1414, 1416 | 2–64 |
| Obszar | 1201, 1202, 1502, 1506, 1507, 1508, 1509 | 3–64 |

[Test](../src/render/multipoint.test.ts) sprawdza każdą pozycję z minimalną liczbą punktów,
nazwę EN, kod encji, pojedynczą ścieżkę i etykiety w SVG. Umiejscowienie etykiet
przy końcach linii jest przybliżone. Przegląd wyglądu według norm pozostaje osobnym zadaniem.
Nazwy bez tłumaczenia PL pochodzą ze słownika EN.

Siatka 800 × 500 jest lokalna. [Renderer](../src/render/multipoint.ts) przelicza ją
na syntetyczny zakres GeoJSON. Współrzędne nie wskazują położenia na mapie.
Szkice pozostają w pamięci komponentu, poza linkiem i eksportem znaku punktowego.

Service Worker buforuje plik silnika przy instalacji lub aktualizacji PWA.
Edytor uruchamia go w oddzielnym Web Workerze dopiero po otwarciu.
Po zamknięciu edytora worker kończy pracę. Po odświeżeniu szkice znikają.

### Pliki lokalne edytora

„Zapisz szkice JSON” zachowuje oba szkice wraz z aktywnym trybem, także przed zakończeniem rysowania.
„Otwórz JSON” sprawdza plik i pokazuje liczbę punktów. Dopiero „Wczytaj” zastępuje oba szkice.
Aby zachować bieżącą pracę, zapisz ją przed wczytaniem innego pliku lub odświeżeniem.

Format `app6-sketch` zachowuje wersję 1 dla pary 1101 i 1201. Inne kombinacje używają
wersji 2, w której klucze `drafts` wskazują dokładnie jedną linię i jeden obszar z katalogu.
Pole `active` musi odpowiadać jednemu z tych kluczy. Starszy edytor otwiera tylko wersję 1.
Obie wersje mieszczą do 64 par liczb całkowitych na szkic.
Początek układu jest w lewym górnym rogu. Zakres edycji to 8–792 w osi X i 8–492 w osi Y.
Limit pliku to 16 KiB. Przykład z niedokończoną linią i pustym obszarem

```json
{"format":"app6-sketch","version":1,"active":"1101","drafts":{"1101":[[100,200]],"1201":[]}}
```

„Eksportuj aktywny SVG” zapisuje poprawnie wyrenderowaną geometrię i etykiety na przezroczystym tle
800 × 500, bez siatki ani uchwytów. Do dalszej edycji służy JSON.
