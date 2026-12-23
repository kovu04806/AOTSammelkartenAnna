# Attack on Titan Karten

Sammelliste und Tauschbörse für vier Leute.

- `app/`: die Webseite (`cards.js` ist die Kartenliste)
- `config/`: Einstellungen für nginx
- `docker-compose.yml`: startet die Seite und holt alle 2 Minuten die neueste Version aus diesem Repo

Start: `docker compose up -d`

Die Haken liegen im Docker-Volume `haken`. Jede Minute kommt eine Kopie in den Ordner `daten` neben der `docker-compose.yml`. Ist das Volume leer, wird die Kopie beim Start zurückgeholt. Der Ordner gehört nicht ins Repo und sollte nicht gelöscht werden.
