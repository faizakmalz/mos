---
name: remote-setup
description: Set up, diagnose, or repair the remote-access path for this project - the Telegram bot and the Tailscale tailnet that gives phone browser access to the OpenCode UI. Use when the user is away from home, reports the bot is silent, says they cannot reach the browser UI, asks for an approval URL, or mentions tailnet, Tailscale, /net, or "open it on my phone".
license: MIT
compatibility: opencode
metadata:
  project: opencode-remote
  surface: telegram
---

## What I do

I get the user back to a working remote loop without them touching the laptop.

## Context you must read first

- `/work/NETWORK.md` — architecture and troubleshooting for the tailnet
- `/work/REMOTE-CHEATSHEET.md` — the phone-side procedure
- `/work/README.md` — all bot commands

These are mounted read-only. **Never print the contents of `.env`** — it holds the
Telegram bot token and the OpenCode password, and anything you write lands in a
Telegram reply.

## Order of diagnosis

Work top-down and stop at the first failure. Never guess; run the command.

1. `/net check` — the user can just send this. It reports server, tailnet,
   approval URL, node name, and peers in one go.
2. If the server is down: `docker compose -f /work/docker-compose.yml ps`
3. If the tailnet is logged out: `/net login` returns a **fresh** approval URL.
   Approval URLs are single-use and expire, so never reuse one from an earlier
   message — fetch a new one.
4. If the node is `Running` but the browser will not load: ask them for
   `/net status`, then have them try `tailscale --socket=/var/run/tailscale/tailscaled.sock serve status`
   via `/run`.
5. Last resort, restarting containers: `/run docker compose -f /work/docker-compose.yml --profile ts restart tailscale`

## Commands I can run for the user

Through `/run` (which is ungated by explicit instruction), the working directory
is `/workspace/MOSApp` and the compose file is at `/work/docker-compose.yml`:

```bash
docker compose -f /work/docker-compose.yml --profile ts ps
docker compose -f /work/docker-compose.yml --profile ts logs tailscale | tail -30
docker compose -f /work/docker-compose.yml --profile ts restart tailscale
tailscale --socket=/var/run/tailscale/tailscaled.sock status
tailscale --socket=/var/run/tailscale/tailscaled.sock ip -4
```

## Hard constraints

- **No public exposure.** Do not add `ports:` to any compose service, and do not
  suggest a public tunnel. The whole design is that nothing is reachable from
  the internet.
- **Never expose `.env`.** Not in a reply, not in a file the agent writes, not
  in a log dump.
- **The laptop must stay awake.** AC sleep is already `never`. If something
  suggests closing the lid, warn them: containers restart but the machine must
  stay on and on AC.
- **Do not commit secrets.** `git` in the container reports a modified tree for
  `/work` mounts; leave them alone.

## How to reply

Short and actionable. Telegram messages are read on a phone:

- Lead with the single next action.
- Give exact URLs and commands in backticks - never paraphrase a URL.
- If they must do something on the phone, say so explicitly.
- Do not dump long command output; quote only the two or three lines that matter.

## Once it works

Tell them to bookmark `https://<node-name>` (OpenCode UI, basic auth
`opencode` + server password) and `https://<node-name>:8443` (MOS web app,
needs `npm run dev` running on the laptop — if it times out, that is why).
The node name is pinned to `TS_HOSTNAME` (default `mos`), so URLs survive
re-auths. Then stop - there is nothing further to do unless they ask.