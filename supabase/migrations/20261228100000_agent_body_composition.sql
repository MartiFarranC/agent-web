-- Mesures d'una bàscula de composició corporal. Totes són opcionals i de tot el cos.
-- La taula ja té l'accés limitat al propietari, i les columnes noves l'hereten.
alter table public.agent_body
  add column bmi numeric check (bmi > 0),
  add column body_fat_pct numeric check (body_fat_pct between 0 and 100),
  add column fat_mass_kg numeric check (fat_mass_kg > 0),
  add column subcutaneous_fat_pct numeric check (subcutaneous_fat_pct between 0 and 100),
  add column visceral_fat numeric check (visceral_fat > 0),
  add column muscle_pct numeric check (muscle_pct between 0 and 100),
  add column muscle_mass_kg numeric check (muscle_mass_kg > 0),
  add column skeletal_muscle_pct numeric check (skeletal_muscle_pct between 0 and 100),
  add column skeletal_muscle_kg numeric check (skeletal_muscle_kg > 0),
  add column bone_pct numeric check (bone_pct between 0 and 100),
  add column bone_mass_kg numeric check (bone_mass_kg > 0),
  add column fat_free_mass_kg numeric check (fat_free_mass_kg > 0),
  add column water_pct numeric check (water_pct between 0 and 100),
  add column water_mass_kg numeric check (water_mass_kg > 0),
  add column protein_pct numeric check (protein_pct between 0 and 100),
  add column protein_mass_kg numeric check (protein_mass_kg > 0),
  add column metabolic_age numeric check (metabolic_age > 0),
  add column bmr_kcal numeric check (bmr_kcal > 0);

comment on table public.agent_body is 'Web Agent, pestanya Cos: pes, cintura i mesures de la bàscula. Per esborrar, posa deleted_at = now().';
comment on column public.agent_body.visceral_fat is 'Índex de la bàscula, sense unitat.';
comment on column public.agent_body.bmr_kcal is 'Metabolisme basal, kcal al dia.';
