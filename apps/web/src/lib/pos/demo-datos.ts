// Copia del catálogo para /pos-demo (solo previews y desarrollo). Los precios
// son los de la base al 11 dic 2026; no se leen de Supabase a propósito, para
// que la demostración no toque producción.
import type { Categoria, Producto, Variante } from './catalogo';
import type { TurnoDto } from './turno';

const IMG = 'https://afvwtoseszjpudelxywn.supabase.co/storage/v1/object/public/productos/';
const C_PIZZA = 'demo-cat-pizza';
const C_PANZ = 'demo-cat-panzerotti';
const C_BEB = 'demo-cat-bebidas';
const C_ADIC = 'demo-cat-adicionales';

export const DEMO_CATEGORIAS: Categoria[] = [
  { id: C_PIZZA, nombre: 'Pizza', orden: 1 },
  { id: C_PANZ, nombre: 'Panzerotti', orden: 2 },
  { id: C_BEB, nombre: 'Bebidas', orden: 3 },
  { id: C_ADIC, nombre: 'Adicionales', orden: 4 },
];

const v = (id: string, nombre: string, precio: number): Variante => ({ id: `${id}-${nombre}`, nombre, precio, precio_oferta: null });
const tamanos = (id: string, a: number, b: number, c: number): Variante[] => [v(id, 'Personal', a), v(id, 'Mediana', b), v(id, 'Grande', c)];

function pizza(id: string, nombre: string, img: string, d: string, p: [number, number, number], destacado = false): Producto {
  return { id, nombre, descripcion: d, imagen_url: IMG + img, destacado, categoria_id: C_PIZZA, variantes: tamanos(id, ...p) };
}

const ADICIONALES = ['Borde de queso', 'Cebolla blanca', 'Champiñón', 'Jamón', 'Pepperoni', 'Pimentón verde', 'Piña', 'Ranchera'];

export const DEMO_PRODUCTOS: Producto[] = [
  pizza('demo-hor', 'Pizza Horebs Especial', 'pizza-horebs-especial.png', 'La firma de la casa: jamón, ranchera, pepperoni, salami, tocineta, cebolla, pimentón y piña caramelizada.', [25000, 40000, 60000], true),
  pizza('demo-haw', 'Pizza Hawaiana', 'pizza-hawaiana.png', 'Jamón curado y piña jugosa sobre queso derretido.', [20000, 35000, 45000], true),
  pizza('demo-bor', 'Pizza Borde de Queso', 'pizza-borde-de-queso.jpg', 'Pizza clásica con el borde relleno de queso extra.', [25000, 40000, 60000]),
  pizza('demo-4es', 'Pizza Cuatro Estaciones', 'pizza-cuatro-estaciones.png', 'Dividida en cuatro secciones.', [20000, 35000, 50000]),
  pizza('demo-jyq', 'Pizza de Jamón y Queso', 'pizza-jamon-queso.png', 'Jamón y queso recién horneada.', [15000, 30000, 40000]),
  pizza('demo-ita', 'Pizza Italiana', 'pizza-italiana.png', 'Especialidad italiana de la casa.', [25000, 40000, 60000]),
  pizza('demo-jmz', 'Pizza Jamón Maíz', 'pizza-jamon-maiz.png', 'Jamón y maíz sobre masa fresca.', [20000, 35000, 50000]),
  pizza('demo-jpo', 'Pizza Jamón Pollo', 'pizza-jamon-pollo.png', 'Jamón curado y pollo.', [20000, 35000, 45000]),
  pizza('demo-mar', 'Pizza Margarita', 'pizza-margarita.jpg', 'Tomate, mozzarella y albahaca.', [10000, 30000, 40000]),
  pizza('demo-pep', 'Pizza Pepperoni', 'pizza-pepperoni.png', 'Generosa cantidad de pepperoni.', [20000, 35000, 50000]),
  pizza('demo-pch', 'Pizza Pollo Champiñón', 'pizza-pollo-champinon.png', 'Pollo y champiñones frescos.', [20000, 35000, 45000]),
  pizza('demo-ran', 'Pizza Ranchera', 'pizza-ranchera.png', 'Con salchicha ranchera.', [16000, 35000, 43000]),
  pizza('demo-3ca', 'Pizza Tres Carnes', 'pizza-tres-carnes.png', 'Salchicha, pepperoni y tocino.', [23000, 38000, 55000]),
  pizza('demo-veg', 'Pizza Vegetariana', 'pizza-vegetariana.png', 'Maíz, champiñón, cebolla y pimentón.', [20000, 35000, 55000]),
  {
    id: 'demo-combo', nombre: 'Combo Personal', descripcion: 'Pizza personal de jamón y queso + bebida + domicilio incluido.', imagen_url: null, destacado: true, categoria_id: C_PIZZA,
    variantes: [v('demo-combo', 'Con Coca-Cola 400 ml', 21900), v('demo-combo', 'Con Jugo Hit 400 ml', 21900)],
  },
  {
    id: 'demo-panz', nombre: 'Panzerotti', descripcion: 'Relleno, en varios sabores.', imagen_url: IMG + 'panzerotti.jpg', destacado: false, categoria_id: C_PANZ,
    variantes: [v('demo-panz', 'Sabor jamón', 18000), v('demo-panz', 'Sabor jamón pollo', 20000), v('demo-panz', 'Sabor hawaiano', 20000), v('demo-panz', 'Sabor ranchero', 20000), v('demo-panz', 'Sabor tres carnes', 23000), v('demo-panz', 'Sabor horebs especial', 25000), v('demo-panz', 'Sabor italiano', 28000)],
  },
  {
    id: 'demo-beb', nombre: 'Bebidas', descripcion: 'Bebidas frías.', imagen_url: IMG + 'bebidas.jpg', destacado: false, categoria_id: C_BEB,
    variantes: [v('demo-beb', 'Agua Cristal', 4000), v('demo-beb', 'Coca-Cola 400ml', 4000), v('demo-beb', 'Jugo Hit 400ml', 4000), v('demo-beb', 'Sprite 400ml', 4000), v('demo-beb', 'Coca-Cola 1.5L', 9000), v('demo-beb', 'Postobón 1.5L', 9000)],
  },
  ...ADICIONALES.map((n): Producto => ({
    id: `demo-ad-${n}`, nombre: `Adicional: ${n}`, descripcion: 'Adicional para tu pizza. Se cobra según el tamaño.', imagen_url: null, destacado: false, categoria_id: C_ADIC,
    variantes: tamanos(`demo-ad-${n}`, 5000, 9000, 12000),
  })),
];

export const DEMO_TURNO: TurnoDto = { id: 'demo-turno', monto_inicial: 0, abierto_en: new Date(0).toISOString(), estado: 'abierto' };
