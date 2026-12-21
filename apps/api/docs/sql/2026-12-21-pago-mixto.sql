-- Pago mixto (21 dic 2026): una parte en efectivo y el resto por transferencia.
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
