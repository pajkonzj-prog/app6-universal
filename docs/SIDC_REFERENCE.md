# Referencja struktury kodu SIDC (APP-6D / MIL-STD-2525D)

Kod 20-cyfrowy (indeksowanie 1-based, w kodzie JS/TS używaj `slice(start-1, end)`):

| Pozycje | Długość | Nazwa pola | Przykładowe wartości |
| :--- | :---: | :--- | :--- |
| **1–2** | 2 | **Version** | `10` = APP-6(D) / 2525D, `13` = APP-6(E) / 2525E |
| **3** | 1 | **Context** | `0` = Reality, `1` = Exercise, `2` = Simulation |
| **4** | 1 | **Standard Identity** | `0` = Pending, `1` = Unknown, `2` = Assumed Friend, `3` = Friend, `4` = Neutral, `5` = Suspect/Joker, `6` = Hostile/Faker |
| **5–6** | 2 | **Symbol Set** | `01` = Air, `05` = Space, `10` = Land Unit, `11` = Land Civilian, `15` = Land Equipment, `20` = Land Installation, `25` = Control Measure, `30` = Sea Surface, `35` = Sea Subsurface |
| **7** | 1 | **Status** | `0` = Present, `1` = Planned/Anticipated, `2` = Present/Fully Capable, `3` = Present/Damaged, `4` = Present/Destroyed, `5` = Present/Full to Capacity |
| **8** | 1 | **HQ / Task Force / Dummy** | `0` = N/A, `1` = Feint/Dummy, `2` = HQ, `3` = Feint/Dummy HQ, `4` = Task Force, `5` = Feint/Dummy TF, `6` = TF HQ, `7` = Feint/Dummy TF HQ |
| **9–10** | 2 | **Amplifier / Echelon / Mobility** | `00` = Unspecified, `11` = Team/Crew, `12` = Squad, `13` = Section, `14` = Platoon, `15` = Company, `16` = Battalion, `17` = Regiment, `18` = Brigade, `21` = Division |
| **11–12** | 2 | **Entity** | Główna kategoria w ramach Symbol Set (np. `12` = Movement and Maneuver w Land Unit) |
| **13–14** | 2 | **Entity Type** | Typ szczegółowy (np. `11` = Infantry) |
| **15–16** | 2 | **Entity Subtype** | Podtyp (np. `02` = Mechanized) |
| **17–18** | 2 | **Modifier 1 (Sector 1)** | Górny modyfikator w ramce (zależny od Symbol Set) |
| **19–20** | 2 | **Modifier 2 (Sector 2)** | Dolny modyfikator w ramce (zależny od Symbol Set) |

## Przykład rozbicia
Kod: `10031000141211020000`
- `10` – APP-6(D)
- `0` – Reality
- `3` – Friend (Własne)
- `10` – Land Unit (Jednostka lądowa)
- `0` – Present (Obecna)
- `0` – Brak HQ/TF/Dummy
- `14` – Platoon (Pluton)
- `121102` – Movement & Maneuver -> Infantry -> Mechanized (Piechota zmechanizowana)
- `00` / `00` – Brak modyfikatorów

## Uwaga do APP-6(E) / MIL-STD-2525E (30 znaków)
Pozycje 1–20 zachowują kompatybilność z powyższą tabelą. Pozycje 21–30 (rozszerzenia, m.in. kod kraju i rozszerzone modyfikatory) muszą być parsowane wyłącznie na podstawie oficjalnego schematu XSD/XML pobranego z repozytorium Esri JMSML – nie zgadywać ręcznie.
