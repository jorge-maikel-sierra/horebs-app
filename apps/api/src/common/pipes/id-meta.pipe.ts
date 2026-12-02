import { BadRequestException, PipeTransform } from '@nestjs/common';

const ID_META = /^\d{1,30}$/;

/** Los ids de Instagram (publicaciones y comentarios) son números largos, no uuid. */
export class IdMetaPipe implements PipeTransform<string, string> {
  transform(valor: string): string {
    if (ID_META.test(valor)) return valor;
    throw new BadRequestException('El identificador no es válido.');
  }
}
