export type Estado = 'pendiente' | 'para_revisar' | 'respondida' | 'descartada' | 'error';

export type Resena = {
  id: string;
  autor: string | null;
  estrellas: number;
  comentario: string | null;
  creada_en: string;
  estado: Estado;
  respuesta: string | null;
  respondida_en: string | null;
  error: string | null;
};

export const FILTROS: { valor: Estado | 'todas'; etiqueta: string }[] = [
  { valor: 'para_revisar', etiqueta: 'Para aprobar' },
  { valor: 'pendiente', etiqueta: 'Borradores' },
  { valor: 'error', etiqueta: 'Con error' },
  { valor: 'respondida', etiqueta: 'Respondidas' },
  { valor: 'todas', etiqueta: 'Todas' },
];

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  para_revisar: 'Para aprobar',
  pendiente: 'Borrador',
  respondida: 'Respondida',
  descartada: 'Descartada',
  error: 'Error al publicar',
};
