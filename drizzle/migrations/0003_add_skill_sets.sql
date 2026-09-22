ALTER TABLE public.practitioners
  ADD COLUMN skill_set text NOT NULL DEFAULT 'Full Stack Developer';

ALTER TABLE public.practitioners
  ADD CONSTRAINT practitioners_skill_set_check CHECK (
    skill_set IN (
      'PMO',
      'Architect',
      'Full Stack Developer',
      'QC',
      'UI/UX Designer',
      'Front End Developer',
      'Back End Developer',
      'Integration Developer'
    )
  );

UPDATE public.practitioners
SET skill_set = CASE ((substring(id from '[0-9]+$')::integer - 1) % 20)
  WHEN 0 THEN 'Architect'
  WHEN 1 THEN 'Integration Developer'
  WHEN 2 THEN 'PMO'
  WHEN 3 THEN 'PMO'
  WHEN 4 THEN 'UI/UX Designer'
  WHEN 5 THEN 'UI/UX Designer'
  WHEN 6 THEN 'QC'
  WHEN 7 THEN 'QC'
  WHEN 8 THEN 'Front End Developer'
  WHEN 9 THEN 'Front End Developer'
  WHEN 10 THEN 'Front End Developer'
  WHEN 11 THEN 'Back End Developer'
  WHEN 12 THEN 'Back End Developer'
  WHEN 13 THEN 'Back End Developer'
  WHEN 14 THEN 'Back End Developer'
  ELSE 'Full Stack Developer'
END;

UPDATE public.opportunities AS opportunity
SET required_roles = transformed.required_roles
FROM (
  SELECT
    o.id,
    jsonb_agg(
      role.value || jsonb_build_object(
        'skillSet',
        (ARRAY[
          'Architect',
          'Integration Developer',
          'Full Stack Developer',
          'Back End Developer',
          'Architect',
          'Integration Developer',
          'Front End Developer',
          'QC',
          'UI/UX Designer',
          'PMO'
        ])[((((substring(o.id from '[0-9]+$')::integer - 1) * 2 + role.ordinality::integer - 1) % 10) + 1)]
      )
      ORDER BY role.ordinality
    ) AS required_roles
  FROM public.opportunities AS o
  CROSS JOIN LATERAL jsonb_array_elements(o.required_roles) WITH ORDINALITY AS role(value, ordinality)
  GROUP BY o.id
) AS transformed
WHERE opportunity.id = transformed.id;