# Słownik PL · weryfikacja terminów (#22)

Źródłem nazw jest [AAP-6 (2017), Słownik terminów i definicji NATO, wydanie polskie](https://wcnjik.wp.mil.pl/u/AAP6PL.pdf). Pozycję wskazuje angielskie hasło w części alfabetycznej. Klucze pochodzą z MIL-STD-2525D, JMSML `094e7647f0bdd001e42fd2a73ba802c995af20aa`. Przypisanie terminu do klucza jest decyzją projektu. AAP-6 nie definiuje tych kodów.

W pierwszej kolejności uzupełniono jednostki lądowe i powtarzające się terminy z innych zestawów. Według #21 zestaw 25 nie miał podglądu SVG w próbie raportowej. Tłumaczenia pozostają przydatne w dekoderze i wyszukiwarce.

| Pozycja AAP-6 (2017) | Nazwa PL | Skrót | Zestaw / sekcja / kod |
| --- | --- | --- | --- |
| civil-military cooperation | Współpraca cywilno-wojskowa | CIMIC | `10/entities/1103` |
| air defence | Obrona powietrzna | OP | `10/entities/1301` |
| counter-intelligence | Kontrwywiad | KW | `10/entities/1502` |
| combat service support | Zabezpieczenie działań bojowych | CSS | `10/entities/1606` |
| electronic warfare | Walka radioelektroniczna | EW | `10/entities/1505`, `25/entities/220102`, `30/modifiers1/05` |
| antisubmarine warfare | Zwalczanie okrętów podwodnych | ASW | `10/modifiers1/74`, `30/modifiers1/03`, `35/modifiers1/01`, `01/entities/110118`, `01/modifiers1/22` |
| combat search and rescue | Działania poszukiwawczo-ratownicze w warunkach bojowych | CSAR | `10/modifiers2/57`, `01/entities/110120`, `01/modifiers1/30` |
| antitank mine | Mina przeciwpancerna | — | `15/entities/2103`, `25/entities/2803` |
| booby trap | Mina pułapka | — | `15/entities/2003`, `25/entities/2807`, `40/entities/110111` |
| decoy | Cel pozorny | — | `30/entities/1206`, `35/entities/1303`, `01/entities/1302` |
| electronic attack | Atak radioelektroniczny | EA | `01/entities/110133`, `01/modifiers1/35` |
| amphibious command ship | Okręt desantowy dowodzenia | — | `30/entities/120301` |
| environmental protection | Ochrona środowiska | EP | `11/entities/1101` |
| battlefield surveillance | Obserwacja pola walki | — | `51/modifiers1/08`, `52/modifiers1/08` |
| early warning | Wczesne ostrzeganie | EW | `51/modifiers1/16`, `52/modifiers1/16`, `53/modifiers1/16`, `54/modifiers1/16` |
| air corridor | Korytarz powietrzny | — | `25/entities/1701` |
| bridgehead line | Rubież przyczółka | — | `25/entities/1414` |
| coordinating point | Punkt koordynacji działań | — | `25/entities/1306` |
| drop zone | Strefa zrzutu | DZ | `25/entities/1506` |
| fire support area | Rejon wsparcia ogniowego | FSA | `25/entities/2410` |
| fire support coordination line | Linia koordynacji wsparcia ogniowego | FSCL | `25/entities/2601` |
| depth contour | Izobata | — | `46/entities/120103` |

Skróty EW¹ i EW² w AAP-6 rozróżnia indeks znaczenia. W polu `short` oba mają postać EW. Dla obrony powietrznej i kontrwywiadu wybrano polskie skróty OP i KW. Synonim „krzywa głębokości” pochodzi z hasła *depth contour*.

Pokrycie surowego PL wzrasta z 9 do 49 z 2711 kluczy. Dziewięć wcześniejszych wpisów z `8b6a077` pozostaje bez zmian i wymaga oddzielnej weryfikacji źródeł. Brakujące klucze nadal korzystają z EN. Link do publikacji służy wyłącznie do weryfikacji dokumentacji.
