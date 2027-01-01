# Sharing and Relay

File > Share Deck makes links that let other people view, comment on or edit a deck, and follow a slide show, from a browser. On the local network the engine serves those links itself on a second port. For people outside the network, formdeck can connect out to a relay the owner runs; the relay only forwards requests and never stores a deck. Sharing is off until the person turns it on, and nothing is shared through a hosted service.

## Layout

| Path | What lives there |
| --- | --- |
| `backend/app/services/share.py` | The network server on port 8298 of every address (`FORMDECK_LAN_PORT` moves it), link tokens in `share-links.json`, roles `view`, `comment` and `edit`, the `fd_share` cookie |
| `backend/app/routers/share.py` | `/api/share`: `me`, overview, relay settings, share settings, create and delete links; the middleware that decides what a guest may call (`allowed`) |
| `backend/app/services/relay.py` | The outgoing WebSocket to the relay's `/tunnel`, the host id and the "Anywhere" link |
| `backend/app/routers/live.py` | Guests join the same live channel; their role limits which steps are accepted |
| `frontend/src/io/guest.ts` | The window when opened from a share link |
| `frontend/src/ui/dialogs-share.ts` | The Share Deck dialog |
| `frontend/src/ui/dialogs-screen.ts` | Show on Another Computer |
| `relay/formdeck_relay.py` | The relay server |
| `relay/README.md` | Running the relay: settings, HTTPS, Caddy, nginx, systemd and Docker, limits and what was tested |
| `relay/Caddyfile.example`, `relay/nginx.conf.example`, `relay/formdeck-relay.service`, `relay/Dockerfile` | Deployment examples |

## How it works

1. The person turns on network sharing and creates a link with a role. The engine starts the network server and gives the link one `http://<address>:8298/s/<token>` address per network address of the computer.
2. A guest opens the link; the cookie ties the browser to that token, and the middleware refuses any path the role does not allow (settings, other decks and the deck list are never reachable).
3. With a relay, the engine opens one outgoing WebSocket to `/tunnel` with one of the relay's tokens. Links gain an "Anywhere" address, `https://relay/h/<host>/s/<token>`, and the relay passes each request through that connection, streamed in 512 KB pieces.
4. Show on Another Computer (`/api/share/screen`) gives a projector's own computer the role `screen`: the view role without the editor. Its address is `http://<address>:8298/<six digits>`; the code lives 10 minutes, ends after ten wrong tries and is refused through the relay, which gets the long link instead. Screens are kept in memory only, so they end with formdeck. While only screens are on, the network server runs but refuses every saved share link.

Every rule is enforced by formdeck itself. Removing a link, turning the relay off or closing formdeck stops access at once.

## The contract

1. Any new route must be checked against the share middleware's `allowed`; a guest must never reach a route that was not written for guests.
2. Guest edits are steps through `STORE.step` like any other, attributed to the guest.
3. The relay stays a dumb forwarder: no deck data, no decisions about roles.

## Gotchas

- Guests must reach a relay over `https://`; formdeck checks the relay's certificate like a browser. A self-signed authority works only when formdeck trusts it (`SSL_CERT_FILE`) and it carries the CA key-usage extension.
- One relay origin serves one formdeck per browser at a time.
- Follow agent is off for guests.

## Related

[[Engine-and-Live-Channel]] · [[Manual-Presenting]] · [[Manual-Review-and-Sharing]]
