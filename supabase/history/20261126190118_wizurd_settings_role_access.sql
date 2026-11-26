-- Allow the database owner to explicitly assume the Wizurd-only roles without inheriting them by default.
grant wizurd_settings_reader, wizurd_settings_admin to postgres with set true;
grant wizurd_settings_reader, wizurd_settings_admin to postgres with inherit false;
