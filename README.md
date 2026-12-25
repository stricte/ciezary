# Ciężary — Plan Treningowy (PWA)

Lekka, mobilna ściąga na siłownię działająca **w 100% lokalnie i offline** (bez backendu, logowania i chmury).

**Adres aplikacji:** [https://stricte.github.io/ciezary/](https://stricte.github.io/ciezary/)

## Funkcje

- **Plan A / B / C** — podział na sekcje (*Mobilność*, *Prep / Pobudzenie*, *Ćwiczenie główne*, *Asystujące*, *Akcesoryjne*, *Dodatki*) z oznaczeniami zapasu powtórzeń (RIR) oraz uwagami technicznymi.
- **Grupowanie ćwiczeń** — wizualne łączenie obwodów (`1A/1B/1C`) oraz superserii (`6A/6B`, `7A/7B`) wraz z przerwami między ćwiczeniami i po całej serii.
- **Ściąga z ostatniego treningu** — przy każdym ćwiczeniu widać ostatnio zapisane ciężary i powtórzenia oraz przycisk **„Przepisz”**.
- **Wygodne wpisywanie na telefonie** — duże przyciski `−` / `+` do zmiany ciężaru (obsługa polskiego przecinka, np. `42,5`) i powtórzeń, skok ciężaru konfigurowany w ustawieniach (`1,25` / `2,5` / `5` kg).
- **Minutnik przerw** — oparty na znaczniku czasu (nie gubi sekund po zablokowaniu ekranu), uruchamia się ręcznie po kliknięciu przerwy lub automatycznie po odhaczeniu serii (`✓`), z sygnałem dźwiękowym i wibracją.
- **Historia i postęp** — lista ukończonych treningów oraz podgląd najlepszego ciężaru i najlepszej serii dla każdego ćwiczenia.
- **Edycja planu** — w zakładce **Plan** możesz uzupełnić **Trening C**, dodawać/edytować/usuwać ćwiczenia, zmieniać ich kolejność oraz wklejać linki do filmików z techniką.
- **Kopia zapasowa (JSON)** — eksport i import wszystkich danych z poziomu zakładki **Plan → Ustawienia**.

## Instalacja na telefonie (jako aplikacja)

- **Android (Chrome / Brave):** otwórz link, kliknij menu `⋮` → **„Dodaj do ekranu głównego”** / **„Zainstaluj aplikację”**.
- **iPhone (Safari):** otwórz link, kliknij ikonę **Udostępnij** → **„Do ekranu początkowego”**.

## Przechowywanie danych

Wszystkie dane (plan, bieżący szkic treningu, historia i ustawienia) zapisują się wyłącznie w pamięci `localStorage` Twojej przeglądarki na telefonie. Dzięki *Service Workerowi* aplikacja działa również bez zasięgu na siłowni.

Aby przenieść dane na inny telefon lub zabezpieczyć historię, użyj przycisku **„Eksportuj JSON”** w zakładce **Plan**.
