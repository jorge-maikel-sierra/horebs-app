import { formatPrecio } from '@/lib/formato';

const NUM = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

export const numeroO = (v: number | null) => (v === null ? '—' : NUM.format(v));
export const pesosO = (v: number | null) => (v === null ? '—' : formatPrecio(Math.round(v)));
export const vecesO = (v: number | null) => (v === null ? '—' : `${NUM.format(v)}x`);
/** Ya viene en 0–100. */
export const porcentajeO = (v: number | null) => (v === null ? '—' : `${NUM.format(v)}%`);
/** Fracción 0–1 → porcentaje. */
export const razonO = (v: number | null) => porcentajeO(v === null ? null : v * 100);
