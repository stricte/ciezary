# Ciężary — Plan Treningowy (PWA)

Lekka, mobilna ściąga na siłownię działająca **w 100% lokalnie i offline** (bez backendu, logowania i chmury).

**Adres aplikacji:** [https://ciezary.softica.pl/](https://ciezary.softica.pl/) · **Polityka prywatności:** [https://ciezary.softica.pl/polityka-prywatnosci](https://ciezary.softica.pl/polityka-prywatnosci)

## Funkcje

- **Dwa tryby widoku: Ściąga (domyślny) i Dziennik** — przełącznik jednym kliknięciem na górze ekranu:
  - **Ściąga:** zwarta lista bez odhaczania serii — od razu widzisz kolejność ćwiczeń, serie × powtórzenia, przerwy, uwagi i ostatni ciężar (tapnięcie w ciężar / `+ ciężar` otwiera szybki zapis, który trafia też do Historii).
  - **Dziennik:** pełne logowanie każdej serii z osobna, odhaczaniem `✓`, przyciskiem „Przepisz” i podsumowaniem treningu.
- **Plan A / B / C** — startowo zawiera przykładowy, ogólny plan FBW jako szablon (możesz go jednym kliknięciem wyczyścić, edytować albo zaimportować własny plik JSON).
- **Podział na sekcje i grupy** — sekcje (*Mobilność*, *Prep / Pobudzenie*, *Ćwiczenie główne*, *Asystujące*, *Akcesoryjne*, *Dodatki*), oznaczenia zapasu powtórzeń (RIR), obwody (`1A/1B`) oraz superserie (`5A/5B`) wraz z przerwami.
- **Ściąga z ostatniego treningu** — przy każdym ćwiczeniu widać ostatnio zapisane ciężary i powtórzenia oraz przycisk **„Przepisz”**.
- **Wygodne wpisywanie na telefonie** — duże przyciski `−` / `+` do zmiany ciężaru (obsługa polskiego przecinka, np. `42,5`) i powtórzeń, skok ciężaru konfigurowany w ustawieniach (`1,25` / `2,5` / `5` kg).
- **Minutnik przerw** — oparty na znaczniku czasu (nie gubi sekund po zablokowaniu ekranu), uruchamia się ręcznie po kliknięciu przerwy lub automatycznie po odhaczeniu serii (`✓`), z sygnałem dźwiękowym i wibracją.
- **Historia i postęp** — lista ukończonych treningów oraz podgląd najlepszego ciężaru i najlepszej serii dla każdego ćwiczenia.
- **Edycja i czyszczenie planu** — w zakładce **Plan** możesz dodawać/edytować/usuwać ćwiczenia, zmieniać ich kolejność, wklejać linki do filmików z techniką, wyczyścić plan do pustych A/B/C albo przywrócić przykładowy szablon.
- **Kopia zapasowa i import własnego planu (JSON)** — w zakładce **Plan → Ustawienia** możesz wyeksportować pełną kopię albo zaimportować zarówno pełną kopię (`plan` + `history` + `settings`), jak i **sam plan** (wtedy obecna historia treningów pozostaje nienaruszona).

## Import własnego planu (JSON)

Przycisk **„Importuj JSON”** akceptuje m.in. sam obiekt planu:

```json
{
  "plan": {
    "version": 2,
    "warmupNote": "5–7 min rozgrzewki ogólnej",
    "workouts": [
      {
        "id": "A",
        "name": "Trening A",
        "exercises": [
          {
            "id": "a-1",
            "code": "1",
            "name": "Przysiad ze sztangą",
            "section": "Ćwiczenie główne",
            "sectionRir": "RIR 2",
            "groupId": null,
            "groupType": null,
            "groupRestAfter": null,
            "groupRestSeconds": 0,
            "setsCount": 3,
            "setsLabel": "3",
            "repRange": "5–8",
            "restText": "przerwa 2–3 min",
            "restSeconds": 150,
            "notes": "",
            "videoUrl": "",
            "trackWeight": true,
            "weightMode": "barbell",
            "barWeight": 20
          }
        ]
      },
      { "id": "B", "name": "Trening B", "exercises": [] },
      { "id": "C", "name": "Trening C", "exercises": [] }
    ]
  }
}
```

## Instalacja na telefonie (jako aplikacja)

- **Android (Chrome / Brave):** otwórz link, kliknij menu `⋮` → **„Dodaj do ekranu głównego”** / **„Zainstaluj aplikację”**.
- **iPhone (Safari):** otwórz link, kliknij ikonę **Udostępnij** → **„Do ekranu początkowego”**.

## Przechowywanie danych

Wszystkie dane (plan, bieżący szkic treningu, historia i ustawienia) zapisują się wyłącznie w pamięci `localStorage` Twojej przeglądarki na telefonie (lub SQLite w aplikacji Android). Dzięki *Service Workerowi* aplikacja działa również bez zasięgu na siłowni.

## Wdrożenie (Cloudflare) i aplikacja Android

- **Web + polityka prywatności (`/polityka-prywatnosci`) + domena `ciezary.softica.pl`:** Cloudflare Workers + Static Assets (`cloudflare.config.ts`, `worker/index.ts`). Wdrożenie ręczne przez GitHub Actions (**Actions → `Deploy to Cloudflare`**) lub lokalnie `npm run cf:build && npx cf deploy --prebuilt --mode production`. Wymagane sekrety: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- **Android / Google Play (`mobile/`):** aplikacja Expo / React Native + SQLite (`pl.softica.ciezary`). Instrukcja budowania `.apk` / `.aab` i teksty do Google Play Console znajdują się w [`mobile/RELEASE.md`](mobile/RELEASE.md).
