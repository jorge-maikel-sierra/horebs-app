import { aMensajeReciente } from './mensajes-recientes.service';

const FILA = {
  id: 'm-1',
  conversacion_id: 'cv-1',
  direccion: 'entrante' as const,
  texto: 'a'.repeat(300),
  created_at: '2026-12-03T20:00:00Z',
  conversaciones_bot: {
    canal: 'whatsapp' as const,
    estado: 'derivado' as const,
    identificador_externo: '573000000000',
  },
};

describe('aMensajeReciente', () => {
  it('aplana el hilo y recorta la vista previa', () => {
    const dto = aMensajeReciente(FILA);
    expect(dto).toMatchObject({
      canal: 'whatsapp',
      estado: 'derivado',
      telefono: '573000000000',
    });
    expect(dto.texto).toHaveLength(140);
    expect(dto).not.toHaveProperty('conversaciones_bot');
  });

  it('fuera de WhatsApp no expone el identificador como teléfono', () => {
    const dto = aMensajeReciente({
      ...FILA,
      conversaciones_bot: { ...FILA.conversaciones_bot, canal: 'instagram' },
    });
    expect(dto.telefono).toBeNull();
  });
});
