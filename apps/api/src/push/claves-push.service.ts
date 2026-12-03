import { Injectable } from '@nestjs/common';
import { generateVAPIDKeys } from 'web-push';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import type { ClavesPush } from './push.tipos';

const FILA_UNICA = 1;

/**
 * Par de claves VAPID del servidor. Se genera solo la primera vez y vive en una
 * tabla sin acceso público: nadie tiene que copiar secretos a mano.
 */
@Injectable()
export class ClavesPushService {
  private claves: ClavesPush | null = null;

  constructor(private readonly supabase: SupabaseService) {}

  async obtener(): Promise<ClavesPush> {
    this.claves ??= (await this.leer()) ?? (await this.crear());
    return this.claves;
  }

  private async leer(): Promise<ClavesPush | null> {
    const { data, error } = await this.supabase
      .getClient()
      .from('push_claves')
      .select('publica, privada')
      .eq('id', FILA_UNICA)
      .maybeSingle<ClavesPush>();
    if (error) throw errorDeBase(error);
    return data;
  }

  private async crear(): Promise<ClavesPush> {
    const { publicKey, privateKey } = generateVAPIDKeys();
    const { error } = await this.supabase
      .getClient()
      .from('push_claves')
      .upsert(
        { id: FILA_UNICA, publica: publicKey, privada: privateKey },
        { onConflict: 'id', ignoreDuplicates: true },
      );
    if (error) throw errorDeBase(error);
    // Se relee: si otra petición la creó a la vez, manda la que quedó guardada.
    const guardadas = await this.leer();
    return guardadas ?? { publica: publicKey, privada: privateKey };
  }
}
