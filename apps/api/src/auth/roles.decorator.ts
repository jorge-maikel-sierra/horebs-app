import { CustomDecorator, SetMetadata } from '@nestjs/common';

export const ROLES = [
  'admin',
  'empleado',
  'mesero',
  'domiciliario',
  'cocina',
] as const;
export type Rol = (typeof ROLES)[number];

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Rol[]): CustomDecorator =>
  SetMetadata(ROLES_KEY, roles);
