# Pokrycie słowników i próba renderowania

W katalogu projektu po instalacji zależności wykonaj
`npm run --silent report:coverage > coverage.json`. Raport powstaje lokalnie.
Skrypt używa modułów aplikacji przez Vite bez nasłuchiwania HTTP.
Nie wchodzi do pakietu PWA ani do pamięci podręcznej service workera.

- `source` podaje rewizję i ograniczenia bazy. `sourceGaps` wylicza brakujące mapy,
  puste etykiety i klucze słownikowe bez odpowiednika w źródle.
  Obecność wszystkich pozycji publikacji normatywnej wymaga odrębnego audytu.
- `en` i `pl` liczą niepuste nazwy w surowych słownikach. `rows` dzieli wynik
  według zestawu i sekcji. `codes` zawiera brakujące klucze, z zerami wiodącymi.
  Odsetki dotyczą kluczy źródła, przy zerowym mianowniku wynoszą null.
  Nie oceniają poprawności doktrynalnej ani synonimów.
- `builder` sprawdza każdą encję przez selectMatch. `unavailable` podaje zestaw/kod.
  `renderer` obejmuje tylko zbudowane SIDC. `noSvg` zawiera zestaw/kod/SIDC.
  Próba używa przykładu z SIDC_REFERENCE.md z niewskazanym amplifikatorem,
  bez modyfikatorów, w kolorze. Obejmuje także kategorie nadrzędne.
  Wynik dotyczy jednej konfiguracji. Nie sprawdza wyglądu, grafiki wielopunktowej
  ani wszystkich kombinacji. Podtypy specjalne pozostają poza trzema sekcjami.
