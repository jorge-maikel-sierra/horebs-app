import type { MensajeConversacion } from './conversaciones.tipos';
import {
  intervinoElEquipo,
  TEXTO_RECORDATORIO_GENERICO,
  textoRecordatorio,
} from './recordatorio-seguimiento';

const mensaje = (
  direccion: MensajeConversacion['direccion'],
  texto: string,
): MensajeConversacion =>
  ({ direccion, texto }) as unknown as MensajeConversacion;

describe('textoRecordatorio (6 dic 2026)', () => {
  it('nombra lo que el bot le anotó', () => {
    const texto = textoRecordatorio([
      mensaje('entrante', '🛒 Pedir ahora'),
      mensaje(
        'saliente_bot',
        '¡Anotado! 🍕\n• 1x Pizza Hawaiana (Grande)\n\n¿Quieres agregar adicionales?',
      ),
    ]);
    expect(texto).toContain('1x Pizza Hawaiana (Grande)');
  });

  it('sin nada anotado usa el genérico', () => {
    expect(textoRecordatorio([mensaje('entrante', 'Hola')])).toBe(
      TEXTO_RECORDATORIO_GENERICO,
    );
  });
});

describe('intervinoElEquipo', () => {
  it('true si una persona escribió en el chat', () => {
    expect(
      intervinoElEquipo([
        mensaje('saliente_humano', 'Ya el combo no está disponible'),
      ]),
    ).toBe(true);
    expect(intervinoElEquipo([mensaje('saliente_bot', 'Hola')])).toBe(false);
  });
});
