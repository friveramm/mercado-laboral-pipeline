ALTER TABLE public.ofertas_laborales
    ADD COLUMN IF NOT EXISTS habilidades_blandas TEXT[];
