import { intencionWhatsapp } from './intenciones-whatsapp';
import { TEXTO_SIN_FACTURA } from './textos-whatsapp';

describe('factura en WhatsApp (caso del 16 dic)', () => {
  it.each([
    'Tienen facturación electrónica?',
    'Por favor factura a nombre de Option SA',
    'necesito la factura',
  ])('"%s" se contesta con el texto fijo', (t) =>
    expect(intencionWhatsapp(t)).toBe('factura'),
  );

  it('una pregunta de precio no se confunde con factura', () => {
    expect(intencionWhatsapp('cuánto vale la mediana')).not.toBe('factura');
  });

  it('el texto dice que no es factura electrónica y no inventa datos', () => {
    expect(TEXTO_SIN_FACTURA).toContain('No es factura electrónica DIAN');
    expect(TEXTO_SIN_FACTURA).not.toMatch(/\$\s?\d/);
  });
});

describe('queja por la demora (caso del 16 dic)', () => {
  it.each([
    'La verdad, no me quedan ganas de volver a pedir, los pedidos se demoran demasiado, casi dos horas es fatal',
    'llevo 2 horas esperando',
    'pésimo servicio',
  ])('"%s" pasa a una persona', (t) =>
    expect(intencionWhatsapp(t)).toBe('urgencia'),
  );

  it('preguntar cuánto se demora sigue siendo una consulta normal', () => {
    expect(intencionWhatsapp('cuánto se demora el domicilio')).toBe('tiempo');
  });
});
