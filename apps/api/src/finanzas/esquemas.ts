import { lista, type Esquema } from '../common/validacion';

export const ESQUEMA_GASTOS_FIJOS: Esquema = {
  gastos: lista(),
};
