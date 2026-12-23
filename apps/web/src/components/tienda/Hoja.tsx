'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'motion/react';
import Icono from './Icono';

const RESPUESTA_S = 0.35;
const GESTO_RAPIDO_PX_S = 300;
const DESACELERACION = 0.998;

/** Dónde terminaría el gesto si siguiera con su impulso (guía de Apple). */
const proyectar = (velocidad: number) =>
  ((velocidad / 1000) * DESACELERACION) / (1 - DESACELERACION);

/** Para cerrar desde una acción del pie con la misma animación. */
export type ControlHoja = { cerrar: () => void };

/**
 * Hoja que sube desde abajo. Se monta abierta; `onCerrar` llega cuando ya
 * bajó, y ahí se desmonta. Es un `<dialog>` modal: el navegador se encarga
 * del foco, de Escape y de dejar inerte lo de atrás.
 */
export default function Hoja({
  ref,
  titulo,
  onCerrar,
  pie,
  children,
}: {
  ref?: Ref<ControlHoja>;
  titulo: string;
  onCerrar: () => void;
  /** Acción fija abajo, al alcance del pulgar. */
  pie: ReactNode;
  children: ReactNode;
}) {
  const idTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const alto = useRef(1);
  const cerrando = useRef(false);
  const sinMovimiento = useReducedMotion();
  const controles = useDragControls();
  const y = useMotionValue(0);
  const opacidad = useTransform(y, (valor) => 1 - Math.min(1, Math.max(0, valor / alto.current)));

  useLayoutEffect(() => {
    const el = dialogo.current;
    if (!el || !panel.current) return;
    el.showModal();
    panel.current.focus({ preventScroll: true });
    alto.current = panel.current.offsetHeight;
    if (!sinMovimiento) {
      y.set(alto.current);
      animate(y, 0, { type: 'spring', bounce: 0, duration: RESPUESTA_S });
    }
    return () => {
      y.stop();
      el.close();
    };
    // Solo al montar: un cambio de preferencia no debe reabrir la hoja.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previo;
    };
  }, []);

  function cerrar(velocidad = 0) {
    if (cerrando.current) return;
    cerrando.current = true;
    if (sinMovimiento) {
      onCerrar();
      return;
    }
    animate(y, alto.current, {
      type: 'spring',
      bounce: 0,
      duration: RESPUESTA_S,
      velocity: velocidad,
      restDelta: 1,
      onComplete: onCerrar,
    });
  }

  useImperativeHandle(ref, () => ({ cerrar: () => cerrar() }));

  function alSoltar(_: unknown, { velocity }: PanInfo) {
    if (y.get() + proyectar(velocity.y) > alto.current / 2) {
      cerrar(velocity.y);
      return;
    }
    const conImpulso = Math.abs(velocity.y) > GESTO_RAPIDO_PX_S;
    animate(y, 0, {
      type: 'spring',
      bounce: conImpulso ? 0.2 : 0,
      duration: RESPUESTA_S,
      velocity: velocity.y,
    });
  }

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      // El navegador puede cerrar sin pasar por `cancel` (segundo Escape).
      onClose={(e) => {
        if (!e.currentTarget.open && !cerrando.current) onCerrar();
      }}
      // `clip` y no `hidden`: al enfocar, el navegador desplazaría el bloque de relleno.
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center overflow-clip bg-transparent p-0 text-tinta backdrop:bg-transparent open:flex"
    >
      <motion.div
        aria-hidden="true"
        style={{ opacity: opacidad }}
        onClick={() => cerrar()}
        className="absolute inset-0 bg-velo"
      />
      <motion.div
        ref={panel}
        tabIndex={-1}
        drag="y"
        dragControls={controles}
        dragListener={false}
        dragConstraints={{ top: 0 }}
        dragElastic={0.15}
        dragMomentum={false}
        onDragEnd={alSoltar}
        style={{ y }}
        // El bloque de abajo tapa el hueco cuando el resorte rebota.
        className="sin-foco relative flex max-h-[92dvh] w-full max-w-[560px] flex-col rounded-t-hoja bg-superficie-alta shadow-hoja after:absolute after:inset-x-0 after:top-full after:h-15 after:bg-superficie-alta"
      >
        <div
          onPointerDown={(e) => {
            if (!(e.target as Element).closest('button')) controles.start(e);
          }}
          className="relative flex shrink-0 cursor-grab touch-none items-center justify-between gap-3 pt-5 pr-3 pb-2 pl-5 select-none active:cursor-grabbing"
        >
          <span
            aria-hidden="true"
            className="absolute top-2 left-1/2 h-[5px] w-9 -translate-x-1/2 rounded-full bg-linea-control"
          />
          <h2 id={idTitulo} className="text-titulo-hoja">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={() => cerrar()}
            aria-label="Cerrar"
            className="presionable grid size-11 shrink-0 place-items-center rounded-full bg-relleno"
          >
            <Icono nombre="cerrar" />
          </button>
        </div>
        <div className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain px-5 pt-2 pb-5">
          {children}
        </div>
        <div className="shrink-0 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {pie}
        </div>
      </motion.div>
    </dialog>
  );
}
