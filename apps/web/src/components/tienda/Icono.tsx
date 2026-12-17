const TRAZOS = {
  abajo: 'm6 9.5 6 6 6-6',
  alerta: 'M12 4 2.8 19.5h18.4L12 4ZM12 10v4.5M12 17v.2',
  atras: 'M15 5.5 8.5 12l6.5 6.5',
  bolsa: 'M5 8h14l-1 12H6L5 8ZM9 8V7a3 3 0 0 1 6 0v1',
  buscar: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  casa: 'm4 11.5 8-7 8 7M6 10v9.5h12V10',
  cerrar: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  copiar:
    'M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM5.5 15A1.5 1.5 0 0 1 4 13.5V6a2 2 0 0 1 2-2h7.5A1.5 1.5 0 0 1 15 5.5',
  corazon: 'M12 20 4.7 12.7a4.7 4.7 0 0 1 6.6-6.6l.7.7.7-.7a4.7 4.7 0 0 1 6.6 6.6L12 20Z',
  efectivo:
    'M5 6.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z',
  flecha: 'm9 5.5 6.5 6.5L9 18.5',
  horno: 'M4 20v-9a8 8 0 0 1 16 0v9H4ZM8 20v-5a4 4 0 0 1 8 0v5',
  luna: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  moto: 'M3.5 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0ZM15.5 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0ZM8.5 17h5l2-6H19M13 7h3l2 7.5M4 13h5l2 4',
  pin: 'M12 21s-7-5.7-7-11a7 7 0 0 1 14 0c0 5.3-7 11-7 11ZM9.5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z',
  quitar: 'M4.5 7h15M9.5 7V5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M6.5 7l.8 11a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-11M10.5 11v5M13.5 11v5',
  recibido: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9.5 8h5M9.5 12h5',
  reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2',
  sol: 'M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  tarjeta:
    'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5ZM3 10h18M7 15h3',
  tienda: 'M4 10v9h16v-9M3 10l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z',
  transferencia: 'M4 9h15M15 5l4 4-4 4M20 16H5M9 12.5 5 16l4 3.5',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export default function Icono({
  nombre,
  tamano = 22,
  relleno = false,
}: {
  nombre: NombreIcono;
  tamano?: number;
  relleno?: boolean;
}) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill={relleno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="block shrink-0"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
