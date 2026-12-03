/**
 * Corre la tarea de una clave solo cuando pasó `esperaMs` sin otra llamada con
 * esa clave: de una ráfaga, sale una sola vez y con lo último.
 *
 * Se usa con los avisos de estado del pedido: el 27 nov 2026 el equipo marcó
 * horno, en camino y entregado en 4 segundos y al cliente le llegaron los tres
 * avisos juntos. Decisión del dueño (3 dic 2026): si cambian varios estados
 * en menos de 2 minutos, solo se avisa el último. En memoria alcanza porque
 * Railway corre un solo proceso de la API; un reinicio pierde lo pendiente.
 */
export class UltimoPorClave {
  private readonly pendientes = new Map<string, NodeJS.Timeout>();

  constructor(private readonly esperaMs: number) {}

  programar(clave: string, tarea: () => void): void {
    const anterior = this.pendientes.get(clave);
    if (anterior) clearTimeout(anterior);
    const timer = setTimeout(() => {
      this.pendientes.delete(clave);
      tarea();
    }, this.esperaMs);
    // Un aviso pendiente no mantiene vivo el proceso al apagarlo.
    timer.unref();
    this.pendientes.set(clave, timer);
  }

  /** Cuántas claves esperan su turno (para pruebas). */
  get enEspera(): number {
    return this.pendientes.size;
  }
}
