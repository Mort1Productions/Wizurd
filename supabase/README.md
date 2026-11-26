# Wizurd's area in the shared Supabase backend

Project reference: `zzdllythqruzbxyppuxe`.

Mortplash already uses `mortplash_private`. Wizurd's settings are stored separately in `wizurd_private.server_settings`. No Mortplash tables, functions, permissions, scheduled jobs, or Edge Functions were changed for this setup.

The settings row with key `game` starts with `chicken_enabled`, `resurrection_enabled`, and `sound_enabled` set to `true`.

## Access

- `wizurd_settings_reader`: SELECT on Wizurd settings only.
- `wizurd_settings_admin`: SELECT, INSERT, and UPDATE on Wizurd settings; no DELETE.
- Both roles are NOLOGIN, NOINHERIT, and NOBYPASSRLS. A future backend connection must be deliberately given the appropriate role; no credentials have been generated or published.
- Shared `anon`, `authenticated`, and `service_role` roles cannot access this private settings table. The private schema is not added to the Data API.
- The database owner can explicitly assume the Wizurd roles for administration and verification.

The browser game currently continues to use its bundled settings. This change prepares private settings storage; it does not expose a browser endpoint or connect the game to the table. A future Wizurd-only backend can read a restricted, cached configuration through the reader role.

## Change ownership

`history/` contains exports of the two confirmed hosted Wizurd migrations, using the versions recorded by Supabase. These files are deliberately outside the CLI's automatic `migrations/` directory: this repository does not own Mortplash's migration history or the whole shared project.

Future changes from this repository must stay within `wizurd_private` and the `wizurd_` roles. Preserve Mortplash's existing objects, auth configuration, API settings, shared keys, and scheduled jobs. Both applications continue to share the project's capacity and availability.

`verify-isolation.sql` checks permissions using the actual restricted roles. Its temporary Wizurd-only write is rolled back, and it never writes Mortplash data.
