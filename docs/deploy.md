# Putting the server online

**Nothing is online yet, and nothing here has been run on a real host.** The two images' steps were run one by one on Linux and the compose file was checked, but no image was ever built: there was no Docker to build it with. Hosting, a domain and a phone company cost money and need the owner's accounts.

## What it takes

A small Linux machine with Docker (1 GB of memory is enough for the server; building the web pages wants 2 GB), and two names pointing at it, for example `api.` and `awaz.` of one domain. A machine in India keeps the data in the country and the wait short.

1. `cp deploy/.env.example deploy/.env`, then fill in the two names.
2. Make the key: `cd services/api; uv run python -m awaz_api.admin new-key`. Put it in `AWAZ_DATA_KEY`, and in a password manager. **Without this key the data cannot be read again. Whoever has both the key and the disk can read all of it.**
3. `docker compose --env-file deploy/.env -f deploy/compose.yaml up -d --build`. Caddy gets the https certificates by itself.
4. Add each dispatcher: `docker compose --env-file deploy/.env -f deploy/compose.yaml exec api python -m awaz_api.admin add-dispatcher NAME`. It asks for a password of at least 12 characters.
5. Build the app with `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEB_URL` set to the two https addresses.

In production mode the server does not start with a missing data key, without https, with a shared console key, or with the pretend phone company. `admin check` says what is missing.

## Keeping it running

- `/healthz` answers when the process is alive, `/readyz` when it can also write to its disk. Point an outside monitor at `/readyz`.
- `/metrics` has counts only, no names, and needs `AWAZ_METRICS_KEY`. Caddy does not pass it on; ask from inside: port 8000 of `api`.
- `admin record` lists who signed in, took, asked and closed, for the last 90 days, without a word of any report.
- One process on one machine. If it stops, the phone still sends its SMS, still rings the contacts itself and catches the server up later. A second machine would need another database; it is not worth it before there are users.
- Backups are deliberately left out: everything is deleted within three days, and a backup would keep it.

## Calls and SMS

`AWAZ_RELAY=twilio` with the four Twilio settings. Even in production **only the numbers in `AWAZ_RELAY_NUMBERS` are called or texted**, and emergency numbers never. Letting it call everyone's contacts is a decision to take once it has been tried, and needs a small change in `Relay._allowed`.

Before SMS to India are relied on: Indian operators drop business SMS from senders and message templates that are not registered with them (DLT). Free text written by a person in an emergency does not fit a template easily. Until this is settled with the phone company, count on the phone's own SMS and on the calls, not on the backup SMS.

## Before real people use it

- Someone who knows Indian data protection law (the DPDP Act) should read what is kept, where and for how long: `docs/api.md`.
- Someone else should try to break in.
- The map asks OpenStreetMap for tiles. Its free servers are not meant for a real service.
- A Bengali and a Hindi speaker must read every sentence.
