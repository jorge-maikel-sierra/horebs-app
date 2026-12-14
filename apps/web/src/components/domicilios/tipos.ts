export interface ZonaDomicilio {
  id: string;
  nombre: string;
  barrios: string[];
}

export interface SugerenciaDomicilio {
  zona_id: string;
  zona_nombre: string;
  pedido_ids: string[];
  /** Minutos que lleva esperando el pedido más viejo. */
  espera_min: number;
  domiciliario_id: string | null;
  domiciliario_nombre: string | null;
}
