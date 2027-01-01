# APP-6 Universal – Specyfikacja Techniczna (MVP)

## 1. Cel projektu
Darmowa aplikacja webowa (PWA, 100% offline-first) do tworzenia, dekodowania, nauki i eksportu znaków taktycznych NATO APP-6(D/E) oraz MIL-STD-2525(D/E) we wszystkich językach państw członkowskich NATO.

## 2. Stack technologiczny
- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **Offline (PWA):** `vite-plugin-pwa` (automatyczna aktualizacja Service Workera w tle)
- **Silnik znaków punktowych:** `milsymbol` (MIT)
- **Silnik grafiki taktycznej (Etap 2):** `mil-sym-ts`
- **Baza standardu:** Esri JMSML (automatyczna synchronizacja przez GitHub Actions)
- **Hosting:** Cloudflare Pages / GitHub Pages

## 3. Architektura katalogów
- `/src/core` – parser i walidator SIDC, konwerter wersji (15 ↔ 20 ↔ 30 znaków)
- `/src/render` – wrappery na `milsymbol` i `mil-sym-ts`
- `/src/i18n` – ładowanie słowników i wyszukiwarka semantyczna (po tagach i skrótach)
- `/src/export` – eksport SVG, PNG (300 DPI), schowek, URL state, KMZ, CoT (ATAK)
- `/src/ui` – interfejs użytkownika (Kreator, Dekoder SIDC, Identyfikator Wizualny)
- `/locales/{lang}/symbols.json` – słowniki narodowe NATO (PL, EN jako wzorzec na start)
- `/scripts` – skrypty Node.js parsujące XML z JMSML do `symbols-master.json`

## 4. Plan wdrożenia
### Etap 1 (MVP)
1. Konfiguracja repozytorium (Vite + React + TS + PWA).
2. Integracja `milsymbol` – podgląd na żywo (kolor + tryb monochromatyczny do druku).
3. **Kreator znaków punktowych** (Przynależność, Wymiar, Status, Szczebel, Encja, Modyfikatory, Amplifikatory tekstowe).
4. **Dekoder SIDC** – wklejenie kodu 20-cyfrowego rozbija go na czytelny opis w wybranym języku.
5. Eksport do SVG, PNG (przezroczyste tło) oraz kopiowanie bezpośrednio do schowka.
6. Pełna obsługa PL i EN + architektura gotowa na pozostałe języki NATO.

### Etap 2 (Rozszerzenie)
1. Identyfikator wizualny („Widzę znak na mapie – co to jest?”).
2. Grafika taktyczna wielopunktowa (`mil-sym-ts`).
3. Eksport taktyczny: KMZ i CoT (Cursor on Target) pod ATAK / WinTAK.
4. Konwerter SIDC między APP-6(B/C), APP-6(D) i APP-6(E).
5. Podpięcie Weblate/Crowdin pod tłumaczenia pozostałych języków NATO.

## 5. Zasady OPSEC
- 100% przetwarzania po stronie klienta (przeglądarki).
- Brak backendu, brak telemetrii, brak zapisywania znaków użytkownika na zewnętrznych serwerach.
