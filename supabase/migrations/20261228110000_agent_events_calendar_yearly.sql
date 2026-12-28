-- Conjunts d'esdeveniments amb color propi, i repetició anual.
alter table public.agent_events
  add column calendar text constraint agent_events_calendar_check check (calendar in ('festius', 'vacances', 'aniversaris')),
  drop constraint agent_events_repeat_check,
  add constraint agent_events_repeat_check check (repeat in ('NONE', 'DAILY', 'WEEKLY', 'YEARLY'));

comment on column public.agent_events.calendar is 'Conjunt de l''esdeveniment: festius, vacances o aniversaris. Buit = sense conjunt.';
