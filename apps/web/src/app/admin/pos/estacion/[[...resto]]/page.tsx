import { redirect } from 'next/navigation';

// La estación aparte se retiró: el POS nuevo vive ahora en /admin/pos.
export default function Pagina(): never {
  redirect('/admin/pos');
}
