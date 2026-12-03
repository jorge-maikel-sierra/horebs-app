import { BadRequestException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import type { ClavesPushService } from './claves-push.service';
import { PushService } from './push.service';

describe('PushService.suscribir', () => {
  const upsert = jest.fn().mockResolvedValue({ error: null });
  const servicio = new PushService(
    {
      getClient: () => ({ from: () => ({ upsert }) }),
    } as unknown as SupabaseService,
    {} as ClavesPushService,
  );

  it('no guarda un endpoint que no sea de un servicio push', async () => {
    await expect(
      servicio.suscribir(
        { endpoint: 'https://interno.local/x', p256dh: 'a', auth: 'b' },
        'u-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('guarda la suscripción del usuario', async () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
    await servicio.suscribir({ endpoint, p256dh: 'a', auth: 'b' }, 'u-1');
    expect(upsert).toHaveBeenCalledWith(
      { endpoint, p256dh: 'a', auth: 'b', usuario_id: 'u-1' },
      { onConflict: 'endpoint' },
    );
  });
});
