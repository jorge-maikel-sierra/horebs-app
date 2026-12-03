/**
 * Sonidos de aviso del panel con Web Audio, sin archivos. El navegador no deja
 * sonar hasta que hay un toque o una tecla en la página: se usa un solo
 * contexto y se desbloquea con el primer gesto (ver `desbloquearSonido`).
 */

export type TipoSonido = 'entrante' | 'bot' | 'derivado' | 'pedido';

type Nota = { hz: number; en: number; dura: number; volumen: number };

// "Entrante" imita el aviso de un chat (dos golpes agudos que suben), sin usar
// el tono de WhatsApp, que es de Meta.
const ENTRANTE: Nota[] = [
  { hz: 988, en: 0, dura: 0.12, volumen: 0.5 },
  { hz: 1319, en: 0.11, dura: 0.22, volumen: 0.5 },
];

const NOTAS: Record<TipoSonido, Nota[]> = {
  entrante: ENTRANTE,
  bot: [{ hz: 740, en: 0, dura: 0.14, volumen: 0.22 }],
  // Un cliente esperando a una persona suena dos veces: no puede pasar de largo.
  derivado: [...ENTRANTE, ...ENTRANTE.map((n) => ({ ...n, en: n.en + 0.5 }))],
  pedido: [
    { hz: 880, en: 0, dura: 0.16, volumen: 0.5 },
    { hz: 1175, en: 0.18, dura: 0.16, volumen: 0.5 },
  ],
};

let contexto: AudioContext | null = null;

function obtenerContexto(): AudioContext | null {
  if (contexto) return contexto;
  const Contexto =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  contexto = Contexto ? new Contexto() : null;
  return contexto;
}

export function sonidoDesbloqueado(): boolean {
  return contexto?.state === 'running';
}

/** Llamar desde un toque, clic o tecla. Devuelve si el sonido quedó habilitado. */
export async function desbloquearSonido(): Promise<boolean> {
  try {
    await obtenerContexto()?.resume();
  } catch {
    return false;
  }
  return sonidoDesbloqueado();
}

function tocarNota(ctx: AudioContext, nota: Nota) {
  const inicio = ctx.currentTime + nota.en;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.frequency.value = nota.hz;
  vol.gain.setValueAtTime(0.0001, inicio);
  vol.gain.exponentialRampToValueAtTime(nota.volumen, inicio + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, inicio + nota.dura);
  osc.connect(vol).connect(ctx.destination);
  osc.start(inicio);
  osc.stop(inicio + nota.dura + 0.01);
}

/** true si de verdad sonó; con el audio bloqueado no hace nada. */
export function sonar(tipo: TipoSonido): boolean {
  try {
    const ctx = obtenerContexto();
    if (!ctx) return false;
    // iOS y Android suspenden el audio al apagar la pantalla: se intenta volver.
    if (ctx.state !== 'running') {
      void ctx.resume();
      return false;
    }
    NOTAS[tipo].forEach((nota) => tocarNota(ctx, nota));
    return true;
  } catch {
    return false;
  }
}
