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

## Druga partia · 50 nazw PL

Źródło jak wyżej, AAP-6 (2017), w tym wykaz terminów zmodyfikowanych i uaktualnionych.
Każdy wiersz wskazuje jeden klucz JMSML. Wybór znaczenia, dopasowanie do zestawu,
normalizacja liczby i pominięcie indeksów znaczeń w skrótach należą do projektu.
Dla pozycji opisanych jako kontekst lub definicja potwierdzono użycie terminu
w haśle złożonym lub jego opisie. Nie są to samodzielne hasła AAP-6.
Skróty pochodzą z haseł lub etykiet JMSML. Zakres weryfikacji obejmuje nazwy,
bez certyfikacji mapowania przez NATO. Pozostałe klucze zachowują dotychczasowe tłumaczenia lub EN.

| Hasło AAP-6 | Etykieta JMSML | Nazwa PL | Klucz |
| --- | --- | --- | --- |
| airborne¹ | Airborne | Powietrznodesantowy | `10/modifiers2/01` |
| airborne command post | Airborne Command Post (ACP) | Powietrzne stanowisko dowodzenia | `01/entities/110115` |
| airfield | Airfield | Lotnisko | `25/entities/1319` |
| altimeter | Altimeter | Wysokościomierz | `51/modifiers1/04` |
| analysis¹ | Analysis | Analiza | `10/entities/1501` |
| area of operations | Area of Operations | Rejon działań | `25/entities/1201` |
| area target | Area Target | Cel powierzchniowy | `25/entities/240801` |
| assembly area² | Assembly Area | Rejon zbiórki | `25/entities/1502` |
| attack helicopter | Attack Helicopter | Śmigłowiec uderzeniowy | `25/entities/151402` |
| attack position | Attack Position | Pozycja wyjściowa do ataku | `25/entities/1516` |
| ballistic missile | Ballistic Missile | Rakietowy pocisk balistyczny | `30/modifiers1/14` |
| battle damage repair | Battle Damage Repair | Naprawa uszkodzeń bojowych | `10/modifiers2/03` |
| boundary | Boundary | Linia rozgraniczenia | `25/entities/1101` |
| capsule¹ | Capsule | Kapsuła | `05/entities/1105` |
| checkpoint¹ | Checkpoint | Punkt odniesienia | `25/entities/1303` |
| contact point¹ | Contact Point | Punkt kontaktowy | `25/entities/1305` |
| contain | Contain | Związać | `25/entities/151204` |
| control¹ | Control | Kierowanie | `10/modifiers2/08` |
| convoy¹ | Convoy | Konwój | `30/entities/121005` |
| cover¹ | Cover | Osłona | `25/entities/342201` |
| deception | Deception | Dezinformacja | `25/entities/23` |
| decision point | Decision Point | Punkt podjęcia decyzji | `25/entities/1307` |
| decontamination¹ | Decontamination | Likwidacja skażeń | `10/modifiers1/15` |
| carrier air group (definicja) | Carrier | Lotniskowiec | `30/entities/1201` |
| depth | Depth | Głębokość | `46/entities/1201` |
| depth curve | Depth Curve | Krzywa głębokości | `46/entities/120102` |
| detention | Detention | Zatrzymanie | `10/modifiers1/16` |
| division¹ a | Division | Dywizja | `10/modifiers1/19` |
| equipment | Equipment | Wyposażenie | `10/modifiers2/14` |
| escort² | Escort | Eskorta | `01/entities/110132` |
| exfiltration | Exfiltration | Ewakuacja | `40/entities/1308` |
| explosive ordnance disposal | Explosive Ordnance Disposal (EOD) | Niszczenie amunicji | `10/entities/1408` |
| extraction zone | Extraction Zone | Rejon wyciągania | `25/entities/1507` |
| fighter | Fighter | Samolot myśliwski | `01/entities/110104` |
| final protective fire | Final Protective Fire (FPF) | Ogień zaporowy | `25/entities/240703` |
| fire control | Fire Control | Kierowanie ogniem | `51/modifiers1/17` |
| combined arms | Combined Arms | Z użyciem połączonych rodzajów wojsk | `10/entities/1210` |
| counter-attack | Counterattack | Przeciuderzenie | `25/entities/3406` |
| anti-air warfare | Antiair Warfare | Morska obrona powietrzna | `30/modifiers1/02` |
| liaison | Liaison | Element łącznikowy | `10/entities/1105` |
| combat support | Combat Support (Maneuver Enhancement) | Wsparcie bojowe | `10/entities/1402` |
| airspace control area | Airspace Control (Corridors) Areas | Obszar kontroli przestrzeni powietrznej | `25/entities/17` |
| air reconnaissance | Reconnaissance | Rozpoznanie powietrzne | `01/entities/110111` |
| ammunition lot (kontekst) | Ammunition | Amunicja | `10/entities/1604` |
| Doppler radar (kontekst) | Radar | Radar | `15/entities/2203` |
| air traffic control centre (kontekst) | Air Traffic Control | Kontrola ruchu lotniczego | `51/modifiers1/06` |
| air surface zone (definicja) | Submarine | Okręt podwodny | `35/entities/1101` |
| airborne early warning and control (definicja) | Airborne Early Warning (AEW) | Statek powietrzny wczesnego ostrzegania | `01/entities/110116` |
| cargo¹ | Cargo | Ładunek | `01/entities/110107` |
| radio direction finding (kontekst EW) | Direction Finding | Namierzanie radiowe | `10/entities/150502` |
