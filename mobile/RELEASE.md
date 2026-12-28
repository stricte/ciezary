# Ciężary — Budowanie Android (.apk / .aab) i publikacja w Google Play

- **Nazwa aplikacji**: `Ciężary`
- **Tytuł w Google Play**: `Ciężary: Ściąga na siłownię` (27/30 znaków)
- **`applicationId`**: `pl.softica.ciezary`
- **Polityka prywatności**: `https://ciezary.softica.pl/polityka-prywatnosci`
- **Repozytorium**: `https://github.com/stricte/ciezary`

---

## 1. Szybki build testowego `.apk` (bez żadnych sekretów)

1. Na GitHubie wejdź w **Actions → `Build Android (Ciężary)` → Run workflow**.
2. Wybierz `build_type`: **`apk`** i kliknij **Run workflow**.
3. Po zakończeniu pobierz artefakt **`ciezary-android-apk`**, rozpakuj i zainstaluj `.apk` na telefonie Android.

---

## 2. Jednorazowe przygotowanie klucza podpisu (`upload keystore`) pod `.aab` (Google Play)

Google Play wymaga podpisanego pliku `.aab` (przy włączonym **Play App Signing** ten klucz pełni rolę klucza *upload key* — trzymaj jego kopię w bezpiecznym miejscu, np. w menedżerze haseł).

### Krok A — Wygeneruj plik `.keystore` (Windows PowerShell / Linux / macOS)
*(Wymaga zainstalowanej Javy — narzędzie `keytool` jest w każdym JDK 17+.)*

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore ciezary-upload.keystore `
  -alias ciezary-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

> **Uwaga:** Nigdy nie commituj pliku `ciezary-upload.keystore` do repozytorium (jest zablokowany w `.gitignore` i `mobile/.gitignore`).

### Krok B — Zakoduj plik do Base64 (Windows PowerShell)
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ciezary-upload.keystore")) | Set-Clipboard
```
*(Na Linux/macOS: `base64 -w 0 ciezary-upload.keystore`)*

### Krok C — Dodaj 4 sekrety w GitHubie
**Settings → Secrets and variables → Actions → New repository secret**:

| Nazwa sekretu | Wartość |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Ciąg Base64 ze schowka (Krok B) |
| `ANDROID_KEYSTORE_PASSWORD` | Hasło magazynu kluczy podane w `keytool` |
| `ANDROID_KEYSTORE_ALIAS` | `ciezary-upload` |
| `ANDROID_KEY_PASSWORD` | Hasło klucza (zwykle takie samo jak `ANDROID_KEYSTORE_PASSWORD`) |

### Krok D — Zbuduj podpisany `.aab`
1. Wejdź w **Actions → `Build Android (Ciężary)` → Run workflow**.
2. Wybierz `build_type`: **`aab`** i wpisz nowy `version_code` (np. `2`, musi być większy niż poprzedni wgrany do Play Console) oraz opcjonalnie `version_name` (np. `1.0.1`). Jeśli zostawisz te pola puste, build użyje wartości z `mobile/app.json`.
3. Pobierz gotowy plik `.aab` z artefaktu **`ciezary-android-aab`** i wgraj do Google Play Console.

---

## 3. Gotowe materiały i teksty do Google Play Console

### Grafiki w `mobile/store-assets/`
- Ikona sklepu (`512×512 PNG`): `mobile/store-assets/play-icon-512.png`
- Baner główny (`1024×500 PNG`): `mobile/store-assets/feature-graphic-1024x500.png`
- Zrzuty ekranu (`1080×1920 PNG`, 9:16): `mobile/store-assets/screenshots/`:
  - `01-sciaga.png` — widok **Ściąga** (Trening A z ostatnimi ciężarami i obwodem)
  - `02-szczegoly-ciezar.png` — szczegóły ćwiczenia i szybka edycja ciężaru/gryfu
  - `03-dziennik-minutnik.png` — tryb **Dziennik** z odhaczonymi seriami i minutnikiem przerw
  - `04-historia-postep.png` — zakładka **Historia → Postęp**
  - `05-plan.png` — edytor **Plan**

### Teksty na kartę w sklepie (język: polski)

**Tytuł (27/30 zn.):**
```
Ciężary: Ściąga na siłownię
```

**Krótki opis (73/80 zn.):**
```
Prosta ściąga treningowa offline: serie, powtórzenia, ciężary i minutnik.
```

**Długi opis (do wklejenia):**
```
Ciężary to prosta, szybka i w 100% darmowa aplikacja na siłownię — bez reklam, bez logowania i bez konieczności połączenia z internetem.

Wchodzisz na siłownię i od razu widzisz, co masz dzisiaj zrobić: kolejność ćwiczeń, liczbę serii, zakres powtórzeń, ostatnie ciężary oraz czas przerwy.

Najważniejsze funkcje:
• Domyślny widok „Ściąga” — przejrzyste karty ćwiczeń z podziałem na sekcje, obwody i superserie.
• Jedno kliknięcie otwiera szczegóły ćwiczenia: szybką zmianę ciężaru (przyciski − / +), wybór trybu (łączny, ×2 dla hantli lub sztanga z dowolną wagą gryfu), uwagi techniczne oraz ostatnie wyniki z oznaczeniem rekordu.
• Opcjonalny pełny tryb „Dziennik” — odhaczanie każdej serii z automatycznym uruchamianiem minutnika przerw.
• Wbudowany minutnik przerw odporny na wygaszenie ekranu (z wibracją po zakończeniu).
• Edytor planu A/B/C (lub dowolnych dni treningowych) oraz historia i podgląd postępu.
• 100% danych przechowywanych lokalnie w pamięci urządzenia (SQLite) oraz eksport/import kopii zapasowej w formacie JSON (kompatybilny z wersją webową).

WAŻNA INFORMACJA:
Aplikacja ma wyłącznie charakter pomocniczy do organizacji własnego planu treningowego. Nie udziela porad medycznych ani fizjoterapeutycznych.
```

### Deklaracje w Google Play Console
- **Kategoria**: Zdrowie i fitness (*Health & Fitness*).
- **Status DSA (Trader / Non-Trader)**: **Non-Trader** (aplikacja w 100% darmowa, bez reklam i mikropłatności).
- **Polityka prywatności**: `https://ciezary.softica.pl/polityka-prywatnosci`
- **Bezpieczeństwo danych (Data Safety)**: aplikacja nie zbiera ani nie udostępnia danych osobowych użytkowników.
- **Reklamy**: Nie zawiera reklam.
- **Dostęp do aplikacji**: Wszystkie funkcje dostępne bez ograniczeń i bez logowania.
- **Testy zamknięte (nowe konto osobiste)**: min. 12 testerów zapisanych przez 14 kolejnych dni przed wnioskiem o produkcję.

---

## 4. Wdrożenie wersji Web, polityki prywatności i domeny `ciezary.softica.pl` na Cloudflare

Wersja webowa oraz polityka prywatności (`/polityka-prywatnosci`, serwowana bezpośrednio z Workera w `worker/index.ts` i `worker/privacy-policy.ts`) są skonfigurowane pod **Cloudflare Workers + Static Assets** (`cloudflare.config.ts`, `domains: ["ciezary.softica.pl"]`).

### Jednorazowa konfiguracja sekretów GitHub
W repozytorium **Settings → Secrets and variables → Actions → New repository secret** dodaj:

| Nazwa sekretu | Wartość |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Token API Cloudflare z uprawnieniami do Workers (Deploy / Routes / Custom Domains dla strefy `softica.pl`) |
| `CLOUDFLARE_ACCOUNT_ID` | ID konta Cloudflare |

### Wdrożenie przez GitHub Actions
1. Wejdź w **Actions → `Deploy to Cloudflare` → Run workflow**.
2. Opcjonalnie zaznacz `dry_run: true`, aby najpierw zweryfikować build bez publikacji.
3. Uruchom z `dry_run: false` — Cloudflare automatycznie wystawi Worker `ciezary`, podepnie domenę **`ciezary.softica.pl`** (HTTPS) i udostępni:
   - `https://ciezary.softica.pl/` — aplikacja webowa (PWA offline),
   - `https://ciezary.softica.pl/polityka-prywatnosci` — polityka prywatności z nagłówkami bezpieczeństwa i CSP.
4. Sprawdź oba adresy w przeglądarce przed zgłoszeniem aplikacji w Google Play Console.
