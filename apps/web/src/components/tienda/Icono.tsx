const TRAZOS = {
  check: 'm5 12.5 4.5 4.5L19 7.5',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  cerrar: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  atras: 'M15 5.5 8.5 12l6.5 6.5',
  reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2',
} as const;

export default function Icono({
  nombre,
  tamano = 22,
}: {
  nombre: keyof typeof TRAZOS;
  tamano?: number;
}) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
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
