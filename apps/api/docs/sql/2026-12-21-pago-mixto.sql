-- Pago mixto (21 dic 2026): una parte en efectivo y el resto por transferencia.
-- (Ojo: esta nota era falsa, ver la corrección al final: sí hay un CHECK en metodo_pago.)
-- `pedidos.metodo_pago` es texto libre (sin CHECK), así que 'mixto' no pide
-- cambios ahí. Solo el pago mixto llena estas columnas; en los demás quedan en NULL.
-- Aplicar ANTES de desplegar el API: el insert de pedidos las nombra.
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS pago_efectivo numeric,
  ADD COLUMN IF NOT EXISTS pago_transferencia numeric;

ALTER TABLE public.pedidos
  DROP CONSTRAINT IF EXISTS pedidos_pago_mixto_chk;
ALTER TABLE public.pedidos
  ADD CONSTRAINT pedidos_pago_mixto_chk CHECK (
    (pago_efectivo IS NULL AND pago_transferencia IS NULL)
    OR (pago_efectivo > 0 AND pago_transferencia > 0)
  );

-- Corrección (23 dic 2026): `pedidos` SÍ tenía un CHECK sobre metodo_pago y
-- rechazaba 'mixto' (cobros mixtos fallaban con "No se pudo acceder a los datos").
ALTER TABLE public.pedidos DROP CONSTRAINT IF EXISTS pedidos_metodo_pago_check;
ALTER TABLE public.pedidos ADD CONSTRAINT pedidos_metodo_pago_check
  CHECK (metodo_pago = ANY (ARRAY['efectivo'::text, 'transferencia'::text, 'tarjeta'::text, 'mixto'::text]));
