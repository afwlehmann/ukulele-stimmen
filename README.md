# Ukulele Stimmgerät

Single-Page-Webapp zum Stimmen einer Ukulele – ohne Build-Schritt, ohne Abhängigkeiten.

**Live:** [afwlehmann.github.io/ukulele-stimmen](https://afwlehmann.github.io/ukulele-stimmen/)

- Mikrofon-Modus: erkennt die Tonhöhe (YIN-artige Autokorrelation) und zeigt die Abweichung in Cent.
- Referenzton-Modus: spielt die gewählte Saite zum Nachstimmen nach Gehör.
- Stimmungen: Standard GCEA (reentrant), Low-G, Baritone DGBE.

## Lokal starten

```sh
python3 -m http.server 8000   # http://localhost:8000
```

Mikrofonzugriff erfordert HTTPS oder `localhost`. Alle Audiodaten bleiben im Browser.

## Hosting

GitHub Pages, Branch `main`, Root `/`.

## Lizenz

[MIT](LICENSE) © 2026 Alexander Lehmann
