# Putting the server online

**Nothing is online yet, and nothing here has been run on a real host.** GitHub builds both images on every push, and the compose file was checked. GitHub also starts them together behind Caddy, with made-up settings, and tries them from outside (`deploy/try.sh`, which works on any machine with Docker). Hosting, a domain and a phone company cost money and need the owner's accounts.

## What it takes

A small Linux machine with Docker (1 GB of memory is enough for the server; building the web pages wants 2 GB), and two names pointing at it, for example `api.` and `awaz.` of one domain. A machine in India keeps the data in the country and the wait short.

1. `cp deploy/.env.example deploy/.env`, then fill in the two names.
2. Make the key: `cd services/api; uv run python -m awaz_api.admin new-key`. Put it in `AWAZ_DATA_KEY`, and in a password manager. **Without this key the data cannot be read again. Whoever has both the key and the disk can read all of it.**
3. `docker compose --env-file deploy/.env -f deploy/compose.yaml up -d --build`. Caddy gets the https certificates by itself.
4. Add each dispatcher: `docker compose --env-file deploy/.env -f deploy/compose.yaml exec api python -m awaz_api.admin add-dispatcher NAME`. It asks for a password of at least 12 characters.
5. Make a code for each person who will use Awaz: the same command with `add-code NAME`, for a pilot with `--days 60`. It is shown once. They type it in under Settings, Code for the live page. If a phone is lost or false reports come: `remove-code NAME`. `codes` lists them. Without a code their SMS and calls go all the same, without the live page.
6. Until this is really in use leave `WEB_BUILD` empty: the pages then say "Simulated 112". For real use set `WEB_BUILD=production` and build again. The app must be a production build too; reports from a test build are marked as a test on the pages.
7. Build the app with `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEB_URL` set to the two https addresses.

In production mode the server does not start with a missing data key, without https, with a shared console key, or with the pretend phone company. `admin check` says what is missing.

## Keeping it running

- `/healthz` answers when the process is alive, `/readyz` when it can also write to its disk. Point an outside monitor at `/readyz`.
- `/metrics` has counts only, no names, and needs `AWAZ_METRICS_KEY`. Caddy does not pass it on; ask from inside: port 8000 of `api`.
- `admin record` lists who signed in, took, asked and closed, for the last 90 days, without a word of any report.
- One process on one machine. If it stops, the phone still sends its SMS, still rings the contacts itself and catches the server up later. A second machine would need another database; it is not worth it before there are users.
- Backups are deliberately left out: everything is deleted within three days, and a backup would keep it.

## Calls and SMS

`AWAZ_RELAY=twilio` with the four Twilio settings. Even in production **only the numbers in `AWAZ_RELAY_NUMBERS` are called or texted**, and emergency numbers never. To let it ring the contacts of everyone who uses Awaz, set `AWAZ_RELAY_ANYONE=yes`. Then every Indian mobile number may be called, and still no emergency number, no number abroad, nothing for a report from a test build, and no more than the hourly and daily limits. Each call costs money: try it with the list first.

Before SMS to India are relied on: Indian operators drop business SMS from senders and message templates that are not registered with them (DLT). Free text written by a person in an emergency does not fit a template easily. Until this is settled with the phone company, count on the phone's own SMS and on the calls, not on the backup SMS.

## Before real people use it

- Someone who knows Indian data protection law (the DPDP Act) should read what is kept, where and for how long: `docs/api.md`.
- Someone else should try to break in.
- The map asks OpenStreetMap for tiles. Its free servers are not meant for a real service. Choose a map service whose terms allow this, and put its address in `MAP_TILES` and whose map it is in `MAP_CREDIT` (`deploy/.env`), then build again. A key in that address can be seen by everybody: tie it to your site's name at the map service. `MAP_TILES=off` shows no map.
- A Bengali and a Hindi speaker must read every sentence.
- The privacy notice and the consent text in `docs/drafts` are drafts. A lawyer must read them.

## How much it can take

`uv run python tools/load.py` in `services/api` starts a server of its own and opens many pages. On a small shared machine, 2026-12-28: 200 incidents with 2,000 open pages and phones, a question to each every 20 seconds. Nothing was lost. Half of the news arrived in 22 ms and all of it in 3.3 s, with the 2,000 pages running on the same machine. That is far more than a pilot. It says nothing about a real network.
