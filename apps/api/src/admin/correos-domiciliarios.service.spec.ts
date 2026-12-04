import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import {
  CorreosDomiciliariosService,
  normalizarCorreo,
} from './correos-domiciliarios.service';

describe('normalizarCorreo', () => {
  it('quita espacios y pasa a minúsculas', () => {
    expect(normalizarCorreo('  Moto@Correo.CO ')).toBe('moto@correo.co');
  });

  it('rechaza algo que no parece un correo', () => {
    expect(() => normalizarCorreo('moto')).toThrow(BadRequestException);
    expect(() => normalizarCorreo('moto @correo.co')).toThrow(
      BadRequestException,
    );
  });
});

describe('CorreosDomiciliariosService', () => {
  function servicioCon(resultado: { data: unknown; error: unknown }) {
    const consulta = {
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue(resultado),
      maybeSingle: jest.fn().mockResolvedValue(resultado),
    };
    const supabase = {
      getClient: () => ({ from: () => consulta }),
    } as unknown as SupabaseService;
    return { svc: new CorreosDomiciliariosService(supabase), consulta };
  }

  it('crea el correo normalizado y sin nombre vacío', async () => {
    const fila = { id: 'a', correo: 'x@y.co', nombre: null, activo: true };
    const { svc, consulta } = servicioCon({ data: fila, error: null });
    await expect(svc.crear({ correo: ' X@Y.co', nombre: '  ' })).resolves.toBe(
      fila,
    );
    expect(consulta.insert).toHaveBeenCalledWith({
      correo: 'x@y.co',
      nombre: null,
    });
  });

  it('pausa un correo sin borrarlo', async () => {
    const fila = { id: 'a', correo: 'x@y.co', nombre: null, activo: false };
    const { svc, consulta } = servicioCon({ data: fila, error: null });
    await expect(svc.cambiarActivo('a', false)).resolves.toBe(fila);
    expect(consulta.update).toHaveBeenCalledWith({ activo: false });
    expect(consulta.eq).toHaveBeenCalledWith('id', 'a');
  });

  it('cambiar un correo que no existe es 404', async () => {
    const { svc } = servicioCon({ data: null, error: null });
    await expect(svc.cambiarActivo('a', true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
