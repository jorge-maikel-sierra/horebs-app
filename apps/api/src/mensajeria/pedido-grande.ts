const MIN_PORCIONES_GRANDE = 20;
const MIN_PIZZAS_GRANDE = 5;
const CANTIDAD = /\b(\d{1,3}) ?(porciones|personas|invitados|pizzas?)\b/g;

// 60 porciones para el 24 de diciembre (11 dic 2026): una cotización así la
// hace una persona, no el bot; antes dependía de que el modelo lo notara.
export function esPedidoGrande(t: string): boolean {
  if (/\bcotiz\w+\b/.test(t)) return true;
  return [...t.matchAll(CANTIDAD)].some(([, n, unidad]) =>
    unidad.startsWith('pizza')
      ? Number(n) >= MIN_PIZZAS_GRANDE
      : Number(n) >= MIN_PORCIONES_GRANDE,
  );
}
