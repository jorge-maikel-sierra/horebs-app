import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CAMPOS_PUBLICACIONES,
  mapearPublicaciones,
} from './comentarios-instagram';
import type {
  PublicacionDto,
  PublicacionGraph,
  ResultadoComentarioDto,
} from './comentarios-instagram.tipos';
import { errorDeGraph } from './graph-errores';

const PUBLICACIONES_RECIENTES = 10;

type MetodoGraph = 'GET' | 'POST' | 'DELETE';

interface LlamadaGraph {
  metodo: MetodoGraph;
  ruta: string;
  cuerpo?: Record<string, unknown>;
  consulta?: Record<string, string>;
}

/**
 * Moderación de comentarios de Instagram desde el panel: ver, comentar,
 * responder, ocultar y eliminar. Usa el token de la Page ligada a la cuenta
 * (`instagram_manage_comments`). Instagram no permite editar un comentario.
 */
@Injectable()
export class ComentariosInstagramService {
  private readonly logger = new Logger(ComentariosInstagramService.name);
  private readonly version: string;
  private readonly token?: string;
  private readonly cuentaId?: string;

  constructor(private readonly config: ConfigService) {
    this.version = this.config.get<string>('META_GRAPH_API_VERSION') ?? 'v21.0';
    this.token = this.config.get<string>('MESSENGER_PAGE_ACCESS_TOKEN');
    this.cuentaId = this.config.get<string>('INSTAGRAM_ACCOUNT_ID');
  }

  async listarPublicaciones(): Promise<PublicacionDto[]> {
    const { data } = await this.llamar<{ data?: PublicacionGraph[] }>({
      metodo: 'GET',
      ruta: `${this.cuentaIdObligatoria()}/media`,
      consulta: {
        fields: CAMPOS_PUBLICACIONES,
        limit: String(PUBLICACIONES_RECIENTES),
      },
    });
    return mapearPublicaciones(data ?? []);
  }

  comentar(publicacionId: string, texto: string): Promise<{ id: string }> {
    return this.llamar<{ id: string }>({
      metodo: 'POST',
      ruta: `${publicacionId}/comments`,
      cuerpo: { message: texto },
    });
  }

  responder(comentarioId: string, texto: string): Promise<{ id: string }> {
    return this.llamar<{ id: string }>({
      metodo: 'POST',
      ruta: `${comentarioId}/replies`,
      cuerpo: { message: texto },
    });
  }

  async ocultar(
    comentarioId: string,
    oculto: boolean,
  ): Promise<ResultadoComentarioDto> {
    await this.llamar<{ success?: boolean }>({
      metodo: 'POST',
      ruta: comentarioId,
      cuerpo: { hide: oculto },
    });
    return { id: comentarioId, oculto };
  }

  async eliminar(comentarioId: string): Promise<void> {
    await this.llamar<{ success?: boolean }>({
      metodo: 'DELETE',
      ruta: comentarioId,
    });
  }

  private cuentaIdObligatoria(): string {
    if (!this.cuentaId) {
      throw new ServiceUnavailableException(
        'Instagram no está configurado (falta INSTAGRAM_ACCOUNT_ID).',
      );
    }
    return this.cuentaId;
  }

  private async llamar<T>(llamada: LlamadaGraph): Promise<T> {
    if (!this.token) {
      throw new ServiceUnavailableException(
        'Instagram no está configurado (falta el token de la Page).',
      );
    }
    const url = new URL(
      `https://graph.facebook.com/${this.version}/${llamada.ruta}`,
    );
    for (const [clave, valor] of Object.entries(llamada.consulta ?? {})) {
      url.searchParams.set(clave, valor);
    }
    const res = await fetch(url, {
      method: llamada.metodo,
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: llamada.cuerpo ? JSON.stringify(llamada.cuerpo) : undefined,
    });
    if (!res.ok) {
      const detalle = await res.text().catch(() => '');
      this.logger.warn(
        `Graph respondió ${res.status} en ${llamada.metodo} ${llamada.ruta}: ${detalle}`,
      );
      throw errorDeGraph(
        res.status,
        'Instagram rechazó la operación sobre el comentario.',
      );
    }
    return (await res.json()) as T;
  }
}
