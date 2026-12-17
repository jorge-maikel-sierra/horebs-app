import type { ReactNode } from 'react';

export type PropsIcono = { tamano?: number };

function Svg({ tamano = 18, children }: PropsIcono & { children: ReactNode }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

export function IconPanel(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="m4 11.5 8-7 8 7" />
      <path d="M6 10v9.5h12V10" />
    </Svg>
  );
}

export function IconPos(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M3 5h2.2l2 10.5h10.6L20 8H6" />
      <path d="M9 19.5h.01M16.5 19.5h.01" />
    </Svg>
  );
}

export function IconPedidos(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M7 3h10a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1Z" />
      <path d="M9 8h6M9 12h6" />
    </Svg>
  );
}

export function IconClientes(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" />
      <path d="M16.5 4.5a3 3 0 0 1 0 5.9" />
    </Svg>
  );
}

export function IconNomina(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M5 6.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" />
      <path d="M9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z" />
    </Svg>
  );
}

export function IconUsuarios(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 8.5a3 3 0 1 1 3.2 3M21 20c0-2.8-1.9-5.1-4.5-5.8" />
    </Svg>
  );
}

export function IconBlog(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M4 19.5V5a2 2 0 0 1 2-2h9l5 5v11.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M14 3v5h5" />
      <path d="M8 13h8M8 17h5" />
    </Svg>
  );
}

export function IconConfig(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1Z" />
    </Svg>
  );
}

export function IconInventario(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
      <path d="m3 7.5 9 4.5 9-4.5M12 12v9" />
    </Svg>
  );
}

export function IconInformes(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 16v-4M13 16V8M18 16v-7" />
    </Svg>
  );
}

export function IconSeguimiento(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M20.5 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4.6a8 8 0 1 1 15.1-3.9Z" />
      <path d="M9 10h6M9 13.5h4" />
    </Svg>
  );
}

export function IconAnuncios(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </Svg>
  );
}

export function IconCocina(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M7 13.5a4 4 0 1 1 1.2-7.8 4 4 0 0 1 7.6 0A4 4 0 1 1 17 13.5V20H7z" />
      <path d="M7 17h10" />
    </Svg>
  );
}

export function IconDomicilios(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M3.5 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0ZM15.5 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z" />
      <path d="M8.5 17h5l2-6H19M13 7h3l2 7.5M4 13h5l2 4" />
    </Svg>
  );
}

export function IconMesas(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M4 9h16M6 9v10M18 9v10M9 5h6" />
    </Svg>
  );
}

export function IconCaja(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M4 11h16v8.5H4zM6.5 11 8 5h8l1.5 6" />
      <path d="M12 14v2.5M10 7.5h4" />
    </Svg>
  );
}

export function IconCatalogo(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M3.5 6.5C9 4 15 4 20.5 6.5L12 20.5 3.5 6.5Z" />
      <path d="M5 9c4.5-2 9.5-2 14 0M11 12.5h.01M13.5 10.5h.01M12 16h.01" />
    </Svg>
  );
}

export function IconMas(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M5 12h.01M12 12h.01M19 12h.01" />
    </Svg>
  );
}

export function IconSalir(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </Svg>
  );
}

export function IconSonido(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </Svg>
  );
}

export function IconSilencio(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </Svg>
  );
}

export function IconBarra(p: PropsIcono = {}) {
  return (
    <Svg {...p}>
      <path d="M4 5h16v14H4zM9 5v14" />
    </Svg>
  );
}
