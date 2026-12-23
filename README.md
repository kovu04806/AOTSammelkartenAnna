# AOT Karten

Sammelliste und Tauschbörse für vier Leute.

- `app/`: die Webseite (`cards.js` ist die Kartenliste)
- `config/`: Einstellungen für nginx
- `docker-compose.yml`: startet die Seite und holt alle 2 Minuten die neueste Version aus diesem Repo

Start: `docker compose up -d`

Die Haken liegen auf dem Server im Ordner `daten` neben der `docker-compose.yml`. Er gehört nicht ins Repo und darf nicht gelöscht werden.
