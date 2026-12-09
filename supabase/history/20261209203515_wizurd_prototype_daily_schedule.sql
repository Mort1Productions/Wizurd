-- Apply only AFTER the account hashes are provisioned and gateway tests pass.
-- Adds one Wizurd-only job. Never updates or unschedules any existing job.
-- Cron uses UTC; hourly invocation also catches up after a transient failure.
do $$ begin
  if exists(select 1 from cron.job where jobname='wizurd-daily-prototype') then
    raise exception 'Wizurd job already exists: inspect it instead of replacing';
  end if;
end $$;
select cron.schedule('wizurd-daily-prototype','0 * * * *','select wizurd_private.game_tick();');
select wizurd_private.game_tick();
