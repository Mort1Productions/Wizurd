# Wizurd in Mort1 Server

Project ref: `zzdllythqruzbxyppuxe`. Wizurd owns `wizurd_private`; Mortplash owns
`mortplash_private`. Both games share project capacity and availability.

## Live online prototype

The Cloudflare Worker calls only `public.wizurd_gateway(text,jsonb,text)`.
Its custom username/password accounts and sessions belong entirely to Wizurd.
No shared Supabase Auth users, hooks, providers, settings, or keys were changed.

The gateway authenticates bcrypt passwords or verifies 256-bit random session
tokens stored as SHA-256 hashes. Sessions expire after seven days, with at most
eight per account. Five wrong passwords lock an account for five minutes.
Unknown logins use a bounded 64-bucket throttle. This prototype has no public
signup, password recovery, MFA, IP-based edge throttling, or account management UI.

The Worker keeps session tokens in Secure, HttpOnly, SameSite=Strict,
`__Host-` cookies on HTTPS, strips them from JSON, rejects foreign origins,
and limits request bodies to 4096 bytes. Local HTTP development uses a separate
non-Secure cookie name. Progress never lives in browser storage; only the local
sound preference does.

## Permissions and the deliberate gateway exception

`wizurd_game_owner` is NOLOGIN, NOINHERIT, NOBYPASSRLS. It owns only the new
Wizurd game tables/functions. New tables enforce RLS, with an owner-only policy.
It has no access to Mortplash or the pre-existing private settings table.
Temporary CREATE privileges needed to assign ownership were revoked before
the migration completed.

`anon` and `authenticated` can execute the public gateway, which deliberately
uses SECURITY DEFINER for custom authentication. Neither can access the private
schema, account/session tables, or helper functions. Every authenticated action
checks the Wizurd session; chest claims also check account ownership. Client
account IDs, stats, levels, rewards, and equipment are never trusted.

Supabase's security advisor reports the two expected warnings for an anonymous
and authenticated executable SECURITY DEFINER gateway. These are reviewed,
intentional exceptions, not a clean advisor result. Keep the empty search_path,
restricted owner, explicit authentication, and private helper grants intact.
See the [anon](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
and [authenticated](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
checks. Do not broaden permissions or substitute a service-role key.

## Rule ownership

| Function | Responsibility |
| --- | --- |
| `game_stats` | Level, equipment, and style stats |
| `game_snapshot` / `game_monster` | Player snapshots / fallback enemies |
| `game_random` / `game_simulate` | Seeded battle event logs |
| `game_tick` | Daily levels, frozen match snapshots, three duels, win chests |
| `game_state` | Current character, equipment, inventory, history, ranking |
| `game_open_chest` | Exactly-once loot, ownership, strict power auto-equipping |
| `public.wizurd_gateway` | Custom authentication, sessions, action validation |

The `wizurd-daily-prototype` cron job invokes `game_tick` hourly at minute zero
in UTC. Successful authenticated requests also tick. An advisory transaction
lock and unique constraints serialize daily writes and claim retries.
The day changes at 00:00 UTC. Levels catch up missed dates; historical duels
for entirely missed outage days are not synthesized. Saved replays remain
unchanged across rule updates.

State pages show the latest 30 battles, latest 100 opened items, oldest 100
pending chests, and first 100 ranking entries. Counts include all saved items
and chests. Open All handles at most 20 chests per action. Items and unopened
chests do not expire.

## Existing settings area

`wizurd_private.server_settings` remains reserved. Its `game` row initially has
chicken, resurrection, and sound enabled. The browser uses bundled settings.
`wizurd_settings_reader` retains SELECT only; `wizurd_settings_admin` retains
SELECT/INSERT/UPDATE without DELETE. Both are NOLOGIN, NOINHERIT, NOBYPASSRLS.
Shared anon/authenticated/service_role and the new game owner cannot read it.

## Maintenance and verification

`history/` contains historical exports using the versions recorded by Supabase.
It is deliberately outside the CLI's automatic migrations directory. This is
not a complete database baseline; never replay or reset the shared project.

Add a new Wizurd-scoped migration for rule changes. Do not rewrite historical
exports or alter Mortplash tables, functions, ACLs, policies, triggers, jobs,
Edge Functions, shared Auth, API exposure, keys, or project settings.

`verify-gameplay.sql` creates disposable Wizurd fixtures in a transaction and
rolls back all writes. It tests the real anon gateway, name handling, invalid
sessions, login throttling, daily idempotency, saved replays, ownership, chest
claims, hunt retries, and logout. `verify-isolation.sql` checks original settings
roles. `protected-fingerprint.sql` compares the protected Mortplash catalog,
functions, ACLs, settings permissions, and non-Wizurd cron configuration.

Release 0.3 retained all protected catalog fingerprints, 21 Mortplash relations,
63 non-Wizurd functions, and existing scheduled jobs. No Mortplash data was
written. Database infrastructure and capacity remain shared.
