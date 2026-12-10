ALTER TABLE public.ofertas_laborales
    ADD COLUMN IF NOT EXISTS experiencia_min_anios NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS experiencia_max_anios NUMERIC(4,1);
