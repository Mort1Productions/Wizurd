# Wizurd online game proposal

Original discussion draft: 2026-11-30. The online 0.3 prototype now implements
the core daily levels, snapshot duels, chests, automatic equipment, fighting
styles, collection, and ranking. See [current prototype rules](PROTOTYPE.md).
The suggestions below remain a design reference; optional features are not
automatically implemented or finalized decisions.

## Player idea

An online game with login and one character per player. Characters improve once
per day and fight other characters. A win awards an unopened chest. Players open
their chests on login, and better equipment is automatically equipped. Goblins
fill opponent slots when suitable player characters are unavailable.

Take inspiration from My Brute's compact character progression and automatic
battles, with Wizurd's own art, setting, equipment, and rules.

## Suggested first playable version

- One wizard per account, with a name and cosmetic choices.
- Four combat attributes: health, magic, armour, and speed.
- One automatic daily level increase with predictable stat growth.
- Three automatic battles per character per server day, including offline players.
- Match against saved player-character snapshots of similar strength. Widen the
  acceptable range only within a fair limit; fill remaining slots with goblins.
- Every scheduled battle consumes one of that character's three attempts.
  An opponent's defensive appearance neither consumes their attempts nor awards
  them an extra chest. This avoids unlimited rewards from being challenged.
- A win gives one chest. Losing never removes equipment or levels.
- Short automatic battles with readable spell effects, a saved event log, replay,
  skip, and a turn limit with a defined draw rule.
- Five equipment slots: staff, hat, robe, boots, and amulet.
- Each slot initially has simple ordered item tiers. A higher-power item in the
  same slot is an unambiguous upgrade; ties keep the equipped item.
  Keep weaker finds in a collection initially. Avoid ambiguous stat trade-offs
  until the equipment comparison rule is designed.
- Chests open on player action, individually or with Open All. Display each item
  and any automatic replacement. Chests do not expire in this initial proposal.
- Offer a persistent fighting style, such as aggressive, balanced, or defensive,
  to provide a meaningful player choice without input during combat.
- Home, daily battle results/replays, chest room, character/equipment, and a simple
  leaderboard are sufficient initial screens.

## Daily ordering and fairness

Use one server calendar and a visible next-reset countdown; suggested reset is
00:00 UTC, displayed in the player's local time. Opening multiple tabs or changing
a device clock cannot grant another daily upgrade.

At reset, apply each due upgrade once, freeze the day's character/equipment
snapshots, select opponents, and resolve battles. Equipment opened later affects
the next day's snapshot; it never changes an already resolved fight. A new player
gets a clearly defined starter day rather than waiting for the next reset.

Use an explainable matchmaking power estimate with fair level bounds. Goblins
scale to the same approximate difficulty and reward rules as player opponents.
Replays must show the recorded fight, not simulate a new result in the browser.

Proposed loss protection: award a small daily participation chest if all three
battles are lost. Balance this separately from win chests. This is optional and
requires a product decision.

## Technical direction

- GitHub: modular source, change history, and deployment.
- Cloudflare: browser game, authenticated game API, and scheduled daily processing.
- Supabase: authentication and durable character, equipment, battle, chest, and
  progression records.
- Server: validate identity and ownership; calculate combat and loot; record the
  battle's input snapshots, rules version, random seed, and event log.
- Daily operations and chest opening must be transactional and safe to retry.
  A character/date upgrade, battle reward, and chest claim can each occur once.
  Two tabs cannot claim a chest twice.
- Bound and batch daily work, record progress, and resume safely after failures.
  Player-facing countdowns do not depend on every battle resolving instantly.

Wizurd gameplay data stays in its isolated area in Mort1 Server. Mortplash data,
functions, and jobs stay untouched. Auth settings and server capacity are shared
at project level: a separate schema alone does not guarantee zero operational
impact. Audit existing Auth hooks and triggers before adding Wizurd signups.
If independent users, authentication configuration, or server capacity is a hard
requirement, a separate Supabase project is the stronger boundary.

## Focused future modules

| Feature | Suggested owner |
| --- | --- |
| Character definitions and base stats | characters |
| Items, slots, and upgrade comparison | equipment |
| Chest contents and rarity tables | loot |
| Battle simulation and saved event logs | combat |
| Daily growth and reset rules | progression |
| Fair player selection and goblin fallback | matchmaking |
| Login and sessions | auth |
| Server/database operations | persistence |

Keep browser presentation separate from authoritative server actions.
Do not implement online rewards in the current browser-only combat module.

## Build order

1. Agree on the daily rules and make a local, accelerated simulation to see whether
   battles and loot are enjoyable.
2. Add login and persistent characters using the agreed isolation boundary.
3. Add authoritative combat, saved replays, and goblin fallback.
4. Add transactional chests, equipment, daily scheduling, and fair matchmaking.
5. Run a small closed test and tune progression and matchmaking before expanding.

Open decisions: offline automatic battles versus player-started battles; daily
battle count; missed-day progression; the participation chest; player-controlled
fighting styles; and whether independent Supabase authentication is required.
