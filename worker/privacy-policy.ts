export const PRIVACY_POLICY_UPDATED_AT = "28 grudnia 2026";

export const PRIVACY_POLICY_HTML = `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Polityka prywatności — Ciężary</title>
    <meta name="description" content="Polityka prywatności aplikacji Android Ciężary (pl.softica.ciezary) oraz wersji webowej ciezary.softica.pl." />
    <meta name="theme-color" content="#111315" />
    <style>
      :root {
        color-scheme: dark;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Plus Jakarta Sans", sans-serif;
        background: #111315;
        color: #f3f4f6;
        line-height: 1.65;
        padding: 32px 18px 56px;
      }
      main {
        max-width: 720px;
        margin: 0 auto;
        background: #191c20;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 18px;
        padding: 28px 24px;
      }
      .badge {
        display: inline-block;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #fbbf24;
        background: rgba(245, 158, 11, 0.13);
        border: 1px solid rgba(245, 158, 11, 0.34);
        padding: 4px 10px;
        border-radius: 999px;
        margin-bottom: 14px;
      }
      h1 {
        margin: 0 0 10px;
        font-size: 28px;
        line-height: 1.25;
      }
      .meta {
        margin: 0 0 24px;
        color: #8b93a1;
        font-size: 14px;
      }
      h2 {
        margin: 26px 0 10px;
        font-size: 18px;
        color: #f3f4f6;
      }
      p, li {
        color: #c5cad3;
        font-size: 15px;
      }
      ul {
        padding-left: 20px;
        margin: 8px 0 14px;
      }
      li {
        margin-bottom: 6px;
      }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 13px;
        background: #22262c;
        color: #f3f4f6;
        padding: 2px 6px;
        border-radius: 6px;
      }
      a {
        color: #fbbf24;
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }
      .notice {
        background: rgba(245, 158, 11, 0.08);
        border: 1px solid rgba(245, 158, 11, 0.28);
        border-radius: 12px;
        padding: 14px 16px;
        margin: 14px 0;
        color: #e5e7eb;
        font-size: 14px;
      }
      footer {
        margin-top: 30px;
        padding-top: 18px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 12px;
        font-size: 14px;
        color: #8b93a1;
      }
    </style>
  </head>
  <body>
    <main>
      <div class="badge">Ciężary · Plan treningowy</div>
      <h1>Polityka prywatności</h1>
      <p class="meta">
        Dotyczy aplikacji mobilnej Android <strong>Ciężary</strong> (<code>pl.softica.ciezary</code>)
        oraz wersji webowej <code>ciezary.softica.pl</code>. Ostatnia aktualizacja: ${PRIVACY_POLICY_UPDATED_AT}.
      </p>

      <h2>1. Brak zbierania danych osobowych</h2>
      <p>
        Aplikacja <strong>Ciężary</strong> działa w 100% lokalnie i offline. Nie wymaga zakładania konta
        ani logowania, nie wyświetla reklam, nie używa zewnętrznych narzędzi analitycznych ani śledzących
        plików cookie i nie zbiera żadnych danych osobowych użytkowników.
      </p>

      <h2>2. Dane przechowywane lokalnie na urządzeniu</h2>
      <p>
        Wszystkie dane treningowe zapisywane są wyłącznie w lokalnej pamięci Twojego urządzenia
        (baza SQLite w aplikacji Android lub <code>localStorage</code> w przeglądarce internetowej):
      </p>
      <ul>
        <li>Twój plan treningowy (dni, ćwiczenia, serie, powtórzenia, przerwy, tryb ciężaru i uwagi),</li>
        <li>historia zapisanych treningów, ciężarów, powtórzeń oraz notatek,</li>
        <li>bieżące szkice treningowe w trybie <em>Dziennik</em> oraz ustawienia aplikacji.</li>
      </ul>
      <p>
        Dane te nie są przesyłane na serwery twórcy aplikacji. Możesz je w dowolnym momencie
        wyeksportować do pliku JSON (kopia zapasowa), wyczyścić w ustawieniach aplikacji lub trwale
        usunąć poprzez odinstalowanie aplikacji albo wyczyszczenie danych przeglądarki.
      </p>

      <h2>3. Połączenia sieciowe i podmioty trzecie</h2>
      <ul>
        <li>
          <strong>Cloudflare (hosting wersji webowej):</strong> wersja webowa jest udostępniana przez
          szyfrowane połączenie HTTPS z domeny <code>ciezary.softica.pl</code> (infrastruktura Cloudflare).
          W ramach standardowej komunikacji internetowej (HTTP/CDN) Cloudflare technicznie przetwarza
          adres IP urządzenia oraz podstawowe nagłówki żądania w celu dostarczenia plików aplikacji
          i ochrony przed nadużyciami.
        </li>
        <li>
          <strong>Zewnętrzne linki wideo:</strong> jeśli samodzielnie dodasz do ćwiczenia zewnętrzny
          link (np. do filmu z techniką na YouTube), aplikacja otworzy go dopiero po Twoim kliknięciu
          w domyślnej przeglądarce lub aplikacji systemowej. Obowiązuje wówczas polityka prywatności
          danego serwisu.
        </li>
        <li>
          <strong>Google Play (Android Vitals):</strong> w przypadku aplikacji pobranej ze sklepu Google Play,
          firma Google może zbierać zanonimizowane dane diagnostyczne o awariach i wydajności aplikacji
          zgodnie z ustawieniami prywatności Twojego urządzenia Android oraz polityką prywatności Google.
        </li>
      </ul>

      <h2>4. Informacja zdrowotna</h2>
      <div class="notice">
        <strong>Ważna informacja:</strong> Aplikacja <strong>Ciężary</strong> jest wyłącznie narzędziem
        ułatwiającym przeglądanie własnego planu treningowego i zapisywanie ciężarów. Nie udziela porad
        medycznych ani fizjoterapeutycznych. W razie wątpliwości dotyczących bezpieczeństwa wykonywania
        ćwiczeń skonsultuj się z lekarzem lub certyfikowanym trenerem.
      </div>

      <h2>5. Kontakt i zmiany polityki</h2>
      <p>
        W sprawach dotyczących prywatności lub zgłoszeń błędów w aplikacji możesz skontaktować się
        z twórcą poprzez adres kontaktowy podany na karcie aplikacji w sklepie Google Play lub
        w repozytorium projektu:
        <a href="https://github.com/stricte/ciezary" rel="noopener noreferrer" target="_blank">
          github.com/stricte/ciezary
        </a>.
      </p>
      <p>
        W przypadku istotnych zmian w sposobie działania aplikacji niniejsza polityka zostanie
        zaktualizowana wraz z nową datą na górze strony.
      </p>

      <footer>
        <span>Ciężary (<code>pl.softica.ciezary</code>)</span>
        <a href="/">Wróć do aplikacji webowej</a>
      </footer>
    </main>
  </body>
</html>
`;
