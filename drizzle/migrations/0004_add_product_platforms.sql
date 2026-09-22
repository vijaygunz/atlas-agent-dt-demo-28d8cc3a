ALTER TABLE public.practitioners
  ADD COLUMN product text NOT NULL DEFAULT 'Platform-agnostic';

ALTER TABLE public.practitioners
  ADD CONSTRAINT practitioners_product_check CHECK (
    product IN (
      'Salesforce',
      'Adobe',
      'SAP',
      'Sitecore',
      'Oracle',
      'Platform-agnostic'
    )
  );

UPDATE public.practitioners
SET product = CASE ((substring(id from '[0-9]+$')::integer - 1) % 20)
  WHEN 0 THEN 'Sitecore'
  WHEN 1 THEN 'Oracle'
  WHEN 2 THEN 'Oracle'
  WHEN 3 THEN 'Adobe'
  WHEN 4 THEN 'Adobe'
  WHEN 5 THEN 'Adobe'
  WHEN 6 THEN 'Platform-agnostic'
  WHEN 7 THEN 'Platform-agnostic'
  WHEN 8 THEN 'Platform-agnostic'
  WHEN 9 THEN 'SAP'
  WHEN 10 THEN 'SAP'
  WHEN 11 THEN 'SAP'
  WHEN 12 THEN 'SAP'
  WHEN 13 THEN 'SAP'
  ELSE 'Salesforce'
END;

UPDATE public.opportunities AS opportunity
SET required_roles = transformed.required_roles
FROM (
  SELECT
    o.id,
    jsonb_agg(
      role.value || jsonb_build_object(
        'product',
        (ARRAY[
          'Sitecore',
          'Sitecore',
          'Adobe',
          'Sitecore',
          'Salesforce',
          'SAP',
          'Sitecore',
          'Adobe',
          'Salesforce',
          'SAP'
        ])[((((substring(o.id from '[0-9]+$')::integer - 1) * 2 + role.ordinality::integer - 1) % 10) + 1)]
      )
      ORDER BY role.ordinality
    ) AS required_roles
  FROM public.opportunities AS o
  CROSS JOIN LATERAL jsonb_array_elements(o.required_roles) WITH ORDINALITY AS role(value, ordinality)
  GROUP BY o.id
) AS transformed
WHERE opportunity.id = transformed.id;