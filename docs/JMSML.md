# Import Esri JMSML

Import działa poza przeglądarką. Nie dodaje żądań sieciowych do PWA, nie zmienia service workera i nie zapisuje nic w locales/. Etykiety źródłowe służą do kontroli danych. Dekoder wyświetla je oddzielnie od wpisów słownikowych PL i EN.

## Źródło i zakres

[Esri, dev, 094e764](https://github.com/Esri/joint-military-symbology-xml/tree/094e7647f0bdd001e42fd2a73ba802c995af20aa) to domyślna gałąź archiwalnego repozytorium. Poniedziałkowa kontrola o 04:00 UTC nie zapewnia aktualizacji norm. SHA i data UTC w meta pochodzą z commitu źródłowego, więc ten sam checkout daje powtarzalny wynik.

| Gałęzie sprawdzone w GitHub | Zawartość instance |
| --- | --- |
| dev, 2525d1-svgs | Base.xml i 24 zestawy |
| dismounted | Base.xml i 25 zestawów, w tym Dismounted.xml |
| master, csm-legacy-icon-fixes-06-2016 | 25 plików z prefiksem jmsml_D_ |

We wszystkich pięciu plikach bazowych opis wersji Base odwołuje się do APP-6(C)/2525D. W master trzy wpisy LegacySymbol w jmsml_D_Mine_Warfare.xml mają to samo xs:ID SEA_MINE_GENERAL_SYM. Import używa dev, gdzie wszystkie 25 dokumentów przechodzi XSD bez wyjątków.

| Standard | Wynik inspekcji |
| --- | --- |
| MIL-STD-2525D | [Base.xml](https://github.com/Esri/joint-military-symbology-xml/blob/094e7647f0bdd001e42fd2a73ba802c995af20aa/instance/Base.xml) zawiera Library Name="2525D" i VersionCode 10. Import obejmuje zawartość XML. Nie potwierdza kompletności względem publikacji normatywnej. |
| APP-6(D) | README na dev deklaruje obsługę. Brak odrębnego słownika do potwierdzenia zgodności poszczególnych pozycji. |
| APP-6(E), MIL-STD-2525E | Nie znaleziono odrębnych baz ani definicji rozszerzenia 21–30. Import odrzuca te konfiguracje. |

[Schema](https://github.com/Esri/joint-military-symbology-xml/tree/094e7647f0bdd001e42fd2a73ba802c995af20aa/schema) zawiera base.xsd, core.xsd i symbolSet.xsd. Pozostałe XSD dotyczą konfiguracji C# i narzędzi dokumentacji. Nowy skrót XSD lub spadek liczebności poniżej punktu odniesienia wymaga przeglądu parsera.

## Uruchomienie z katalogu projektu

Wymagane są Git, Node 20 i Python 3 z lxml (Ubuntu, pakiet python3-lxml). Zmienna PYTHON wskazuje interpreter, domyślnie python3.

```sh
git clone --branch dev --depth 1 https://github.com/Esri/joint-military-symbology-xml.git ../jmsml
node scripts/parse-jmsml.mjs ../jmsml scripts/jmsml.json
node scripts/parse-jmsml.mjs ../jmsml scripts/jmsml.json --validate
npm ci
npm test
```

Tryb --validate ponownie sprawdza XML, czyta zapisany JSON i porównuje całość z projekcją źródła. Generowanie zastępuje plik atomowo. Workflow może otworzyć PR, jeśli ustawienia repozytorium pozwalają GitHub Actions tworzyć PR.

## Aktualizacja skrótów XSD

1. W czystej kopii Esri z pełną historią porównaj commit z pola `meta.sha` w `src/data/symbols-master.json` z wybranym commitem poleceniem `git diff <stary-SHA> <nowy-SHA> -- schema/`. Sprawdź zgodność zmian z parserem oraz wszystkie odwołania XSD. Wstrzymaj aktualizację, jeśli schemat odwołuje się do plików spoza listy `SCHEMAS`.
2. W katalogu Esri wykonaj `git switch --detach <nowy-SHA>` i sprawdź, czy `git status --porcelain` nic nie zwraca. Oblicz skróty poleceniem `sha256sum schema/base.xsd schema/core.xsd schema/symbolSet.xsd`.
3. W `SCHEMAS` w `scripts/jmsml_xml.py` podmień tylko skróty zatwierdzonych zmian. Zachowaj kontrolę SHA-256. Na tym samym źródle powtórz import, walidację z `--validate` i testy opisane wyżej. Przed wysłaniem PR przejrzyj różnice w `src/data/symbols-master.json`.

## Klucze słownika

- entities[ss] zachowuje 144 encje, 935 typów i 1004 podtypy pod kluczami o długości 2, 4 i 6 cyfr. Klucze powstają przez konkatenację kodów przodków bez dopisywania zer. Cztery specjalne podtypy są osobno w specialSubtypes[ss].
- modifiers1[ss] i modifiers2[ss] zawierają 479 i 149 wpisów. Pusta mapa oznacza brak sektora w XML.
- amplifiers łączy kod grupy z kodem elementu w AmplifierGroups. Lista tekstowych Amplifiers na poziomie Library ma inne przeznaczenie.
- Dla przykładu z SIDC_REFERENCE.md zestaw 10 i ścieżka 12 → 1211 → 121102 prowadzą do Armored/Mechanized/Tracked. Kod 14 oznacza Platoon/Detachment. Pole HQ/TF/Dummy o wartości 0 ma w XML etykietę Unknown. Test sprawdza etykiety źródłowe niezależnie od skrótów z dokumentacji.

Dane pochodzą z Esri, Copyright 2014 Esri. Konwersja XML do JSON i wybór pól są zmianami projektu. [Licencja Apache-2.0](../src/data/JMSML-LICENSE.txt).
