import { destinatarioWhatsapp, esTelefonoWhatsapp } from './id-whatsapp';

describe('id de WhatsApp', () => {
  it('distingue un teléfono de un BSUID', () => {
    expect(esTelefonoWhatsapp('573157861208')).toBe(true);
    expect(esTelefonoWhatsapp('CO.13491208655302741918')).toBe(false);
  });

  it('a un teléfono le escribe con to y a un BSUID con recipient', () => {
    expect(destinatarioWhatsapp('573157861208')).toEqual({
      to: '573157861208',
    });
    expect(destinatarioWhatsapp('CO.13491208655302741918')).toEqual({
      recipient: 'CO.13491208655302741918',
    });
  });
});
