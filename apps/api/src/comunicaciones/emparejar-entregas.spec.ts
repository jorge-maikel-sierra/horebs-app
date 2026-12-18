import { emparejarEntregas } from './emparejar-entregas';

const m = (id: string, hora: string) => ({
  id,
  created_at: `2026-12-10T22:${hora}Z`,
});
const e = (id: string, hora: string) => ({
  id,
  ocurrio_en: `2026-12-10T22:${hora}Z`,
});

describe('emparejarEntregas', () => {
  it('une cada mensaje con la entrega más cercana', () => {
    const r = emparejarEntregas(
      [m('m1', '00:00'), m('m2', '00:10')],
      [e('e2', '00:11'), e('e1', '00:01')],
    );
    expect(r.get('m1')).toBe('e1');
    expect(r.get('m2')).toBe('e2');
  });

  it('una entrega no se reparte entre dos mensajes', () => {
    const r = emparejarEntregas(
      [m('m1', '00:00'), m('m2', '00:02')],
      [e('e1', '00:01')],
    );
    expect(r.size).toBe(1);
  });

  it('fuera de la ventana de 20 s no se une', () => {
    expect(emparejarEntregas([m('m1', '00:00')], [e('e1', '00:30')]).size).toBe(
      0,
    );
  });

  it('sin entregas o sin mensajes no hay pares', () => {
    expect(emparejarEntregas([], [e('e1', '00:00')]).size).toBe(0);
    expect(emparejarEntregas([m('m1', '00:00')], []).size).toBe(0);
  });
});
