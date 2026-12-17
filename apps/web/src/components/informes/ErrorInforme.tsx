export default function ErrorInforme({
  mensaje,
  onReintentar,
  titulo = 'No pudimos cargar el informe',
}: {
  mensaje: string;
  titulo?: string;
  onReintentar: () => void;
}) {
  return (
    <div
      role="alert"
      className="mt-6 flex flex-col items-start gap-3 rounded-tarjeta border border-peligro bg-peligro-suave p-5 @xl:flex-row @xl:items-center @xl:justify-between"
    >
      <div>
        <p className="text-apoyo font-semibold text-peligro">
          {titulo}
        </p>
        <p className="mt-0.5 text-apoyo text-peligro">{mensaje}</p>
      </div>
      <button
        type="button"
        onClick={onReintentar}
        className="presionable h-11 shrink-0 rounded-control bg-peligro px-4 text-apoyo font-semibold text-superficie hover:bg-peligro"
      >
        Reintentar
      </button>
    </div>
  );
}
