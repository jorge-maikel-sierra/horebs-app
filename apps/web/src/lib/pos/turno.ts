export type TurnoDto = {
  id: string;
  monto_inicial: number;
  abierto_en: string;
  estado: 'abierto' | 'cerrado';
};
