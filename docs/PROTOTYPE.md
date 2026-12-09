# Wizurd 0.3 rules

The prototype implements the daily battler proposed for Wizurd, with brief UI
labels and a forest camp. These are the current rules, not future promises.

## Daily loop

Each account owns one wizard. Logins are fixed; the character name can change
at entry or through the account button. An empty entry name retains the saved
name. Names allow 2–18 characters and reject control characters.

At 00:00 UTC, every wizard gains one level. The next successful daily tick freezes
character, equipment, and style snapshots, then resolves three duels per account.
An hourly job runs even when nobody logs in. The camp shows a reset countdown.
Missed levels catch up by calendar date; entirely missed outage days do not
create retroactive duels or chests.

Opponents come from the day's saved snapshots, within three levels. Empty slots
use goblin scouts or moss slimes. A defender's appearance does not spend that
defender's daily attempts or grant extra rewards. Equipment or style changes
after the snapshot affect future daily duels and fresh practice/hunts, never
an already saved result.

Victories grant one unopened chest, one win, and +12 rating. Defeats record one
loss and −8 rating, with a zero floor. Draws grant no chest or rating change.
Losing never removes equipment. Everyone receives one welcome chest.

## Chests and equipment

Open chests individually or with Open All. An item occupies staff, hat, robe,
boots, or amulet. Higher power replaces the same slot automatically; ties retain
the old item. Every find remains in the collection. Chests do not expire.

| Rarity | Roll share | Power |
| --- | --- | --- |
| Common | 65% | Chest level + 1 |
| Rare | 25% | Chest level + 4 |
| Epic | 8% | Chest level + 7 |
| Legendary | 2% | Chest level + 10 |

Welcome loot is at least rare. Each slot has four named tiers. Chests keep the
level at which they were earned. Repeated or concurrent claims return the
original item; they do not reroll loot.

## Battle rules

Health = 30 + 4 × level + 3 × robe power + amulet power.
Magic = 7 + level + 2 × staff power + floor(amulet power / 2).
Armour = 2 + floor(level / 3) + hat power + robe power.
Speed = 5 + floor(level / 5) + boots power.

Balanced leaves these values unchanged. Aggressive adds 15% magic and removes
one armour. Defensive adds 10% health, two armour, and removes 5% magic.
Percentages round to integers. Armour cannot fall below zero.

The faster fighter attacks first; equal speed uses a seeded coin toss. Damage
is at least two, with an armour reduction, small seeded variation, and a 10%
critical chance. A battle stops on defeat or after 40 rounds. The chicken helps
in monster practice and hunts; it remains a cosmetic companion in player duels.
All battle events are saved on the server. Replays never reroll them. The first
seeded day used rules version 1; version 2 fixes equal-speed initiative and
chicken critical labels while retaining old saved replays.

## Extra play

The daily hunt is one additional saved monster encounter per UTC date. A win
can grant one chest. Reopening it replays the same result. Practice and ranking
sparring are unranked, use current equipment, and grant no rewards or history.

## Prototype limits

Ten provisioned username/password accounts; no public registration, password
reset, email verification, or MFA. These are shared test credentials intended
for playtesting. Do not use personal passwords or sensitive profile information.
The shared Supabase project still shares capacity with Mortplash; separate
schemas and permissions isolate game data, not compute or outages.

No shop, purchases, chat, guilds, or manual inventory management. Only hats alter
the wizard's worn sprite in this version; all equipment slots affect stats and
have collection artwork. UI fixtures used during QA are never deployed.
