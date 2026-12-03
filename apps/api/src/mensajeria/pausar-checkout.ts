import { errorDeBase } from '../common/error-de-base';
import type { SupabaseService } from '../supabase/supabase.service';
import { payloadPausaCheckout } from './conversaciones-reglas';
import type { CheckoutWhatsapp } from './conversaciones.tipos';

/** Guarda el cambio de estado hecho a mano y pausa el checkout a medias. */
export async function aplicarEstadoManual(
  supabase: SupabaseService,
  id: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase
    .getClient()
    .from('conversaciones_bot')
    .update(payload)
    .eq('id', id);
  if (error) throw errorDeBase(error);
  await pausarCheckout(supabase, id);
}

async function pausarCheckout(
  supabase: SupabaseService,
  id: string,
): Promise<void> {
  const { data, error } = await supabase
    .getClient()
    .from('conversaciones_bot')
    .select('checkout')
    .eq('id', id)
    .maybeSingle<{ checkout: CheckoutWhatsapp | null }>();
  if (error) throw errorDeBase(error);
  if (!data?.checkout) return;
  const { error: alPausar } = await supabase
    .getClient()
    .from('conversaciones_bot')
    .update(payloadPausaCheckout(data.checkout))
    .eq('id', id);
  if (alPausar) throw errorDeBase(alPausar);
}
