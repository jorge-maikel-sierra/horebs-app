import { BadRequestException, PipeTransform } from '@nestjs/common';

const ISO_CON_ZONA = /^\d{4}-\d{2}-\d{2}T[\d:.]{8,12}(Z|[+-]\d{2}:\d{2})$/;

/** Instante ISO 8601 con zona (cursor de paginación); si es opcional y falta, devuelve undefined. */
export class MarcaTiempoPipe implements PipeTransform<
  string | undefined,
  string | undefined
> {
  constructor(private readonly nombre: string) {}

  transform(valor: string | undefined): string | undefined {
    if (valor === undefined || valor === '') return undefined;
    if (!ISO_CON_ZONA.test(valor) || Number.isNaN(Date.parse(valor))) {
      throw new BadRequestException(
        `El parámetro "${this.nombre}" debe ser un instante ISO 8601 con zona horaria.`,
      );
    }
    return valor;
  }
}
