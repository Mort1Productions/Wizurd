# Prototype 0.3 verification

Release checks on 2026-12-09:

- JavaScript syntax/import checks and unchanged dimensions/checksums for all
  fourteen uploaded sprite PNGs passed.
- Fourteen Node tests passed, covering secure session transport, upstream errors,
  invalid requests, bounded UTF-8 bodies, deterministic local replay, health,
  death, and sprite direction/frame rules.
- Live Worker-handler-to-Supabase HTTP checks signed in all ten provisioned
  accounts, checked saved names and secure cookie output, rejected cross-account
  chest access, tested fresh server practice without rewards, saved/restored a
  name, and revoked every verification session.
- Rollback-only database verification passed for the actual anon gateway,
  permissions, failed login locks, invalid/revoked sessions, optional entry names,
  exactly-once daily battles and level catchup, chest ownership and retry safety,
  automatic first-item equipment, hunt retries, and deterministic saved seeds.
- Two hundred equal-stat rules-version-2 battles produced 95 wins / 105 losses.
  Earlier saved results remain unchanged.
- Browser QA used temporary UI fixtures populated with real server replay data;
  it did not require signing into a third-party account or expose credentials.
  Camp, item reveal, Open All, equipment/collection, daily history, ranking,
  names containing HTML characters, pause, speed, skip, replay, and a goblin
  encounter were checked. Fixtures were removed before publishing.
- 320- and 390-pixel phone frames had no page-level horizontal overflow, including
  a long character name. Phone battle controls and dialog layout were inspected.
- The Wizurd-only hourly job is active. Protected Mortplash schema, relations,
  functions, permissions, original settings grants, and non-Wizurd cron hashes
  match the pre-change values: 21 relations and 63 non-Wizurd functions.

Supabase's security advisor completes with the two documented deliberate
SECURITY DEFINER gateway warnings. See `supabase/README.md` for the restricted
owner and explicit custom-auth checks. This remains a ten-account playtest,
with no public signup, password recovery, or dedicated database capacity.
