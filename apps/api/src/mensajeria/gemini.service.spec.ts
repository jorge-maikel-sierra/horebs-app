import { MENSAJE_DERIVACION } from './aviso-equipo.service';
import type { ConversacionesService } from './conversaciones.service';
import type { DespachoHerramientasService } from './despacho-herramientas.service';
import type { EnvioHerramientasService } from './envio-herramientas.service';
import type {
  GeminiClienteService,
  RespuestaInteraction,
} from './gemini-cliente.service';
import { GeminiService } from './gemini.service';
import type { ContextoHerramienta } from './herramientas-bot.tipos';

const CTX: ContextoHerramienta = {
  canal: 'whatsapp',
  identificadorExterno: '573157861208',
  telefono: '573157861208',
  conversacionId: 'cv-1',
};

const texto = (id: string, t: string): RespuestaInteraction =>
  ({
    id,
    status: 'completed',
    steps: [{ type: 'model_output', content: [{ type: 'text', text: t }] }],
  }) as unknown as RespuestaInteraction;

const conHerramienta = (id: string, name: string): RespuestaInteraction =>
  ({
    id,
    status: 'requires_action',
    steps: [{ type: 'function_call', id: 'call-1', name, arguments: {} }],
  }) as unknown as RespuestaInteraction;

interface Opciones {
  botYaRespondio?: boolean;
  configurado?: boolean;
  dentroDelLimite?: boolean;
  respuestas?: (RespuestaInteraction | Error)[];
  mandoElMensaje?: boolean | string;
  resultado?: string | null;
  mensajes?: { direccion: string; texto: string }[];
}

function crearServicio(opciones: Opciones = {}) {
  const respuestas = [...(opciones.respuestas ?? [texto('r-1', 'Hola')])];
  const guardadas: string[] = [];
  const derivaciones: number[] = [];
  const llamadas: Array<{ model: string; system_instruction?: string }> = [];
  const cliente = {
    configurado: opciones.configurado ?? true,
    modelo: 'modelo-1',
    llamar: (params: { model: string; system_instruction?: string }) => {
      llamadas.push(params);
      const siguiente = respuestas.shift();
      if (siguiente instanceof Error) return Promise.reject(siguiente);
      return Promise.resolve(siguiente);
    },
  };
  const conversaciones = {
    listarMensajes: () => Promise.resolve(opciones.mensajes ?? []),
    dentroDelLimiteDeMensajes: () =>
      Promise.resolve(opciones.dentroDelLimite ?? true),
    obtenerUltimaInteraccionGemini: () => Promise.resolve(null),
    botYaRespondio: () => Promise.resolve(opciones.botYaRespondio ?? false),
    guardarInteraccionGemini: (
      _c: string,
      _id: string,
      interaccion: string,
    ) => {
      guardadas.push(interaccion);
      return Promise.resolve();
    },
  };
  const envios = {
    mandoElMensaje: () => Promise.resolve(opciones.mandoElMensaje ?? false),
  };
  const despacho = {
    resultado: () =>
      Promise.resolve(
        opciones.resultado === undefined ? 'listo' : opciones.resultado,
      ),
    derivar: () => {
      derivaciones.push(1);
      return Promise.resolve('derivado');
    },
  };
  const servicio = new GeminiService(
    cliente as unknown as GeminiClienteService,
    conversaciones as unknown as ConversacionesService,
    envios as unknown as EnvioHerramientasService,
    despacho as unknown as DespachoHerramientasService,
  );
  return { servicio, guardadas, derivaciones, llamadas };
}

describe('GeminiService.responder', () => {
  it('sin configurar avisa que no puede responder y ofrece una persona', async () => {
    const { servicio } = crearServicio({ configurado: false });

    await expect(servicio.responder(CTX, 'hola')).resolves.toContain(
      'escribe *humano*',
    );
  });

  it('pasado el límite de mensajes pide esperar y no llama al modelo', async () => {
    const { servicio, guardadas } = crearServicio({ dentroDelLimite: false });

    await expect(servicio.responder(CTX, 'hola')).resolves.toContain(
      'muchos mensajes seguidos',
    );
    expect(guardadas).toEqual([]);
  });

  it('responde con el texto del modelo y guarda la interacción', async () => {
    const { servicio, guardadas } = crearServicio({
      respuestas: [texto('r-1', 'Claro, ¿de qué tamaño?')],
    });

    await expect(servicio.responder(CTX, 'una pizza')).resolves.toBe(
      'Claro, ¿de qué tamaño?',
    );
    expect(guardadas).toEqual(['r-1']);
  });

  it('corrige el Markdown del modelo al formato de WhatsApp', async () => {
    const { servicio } = crearServicio({
      respuestas: [texto('r-1', '**Hawaiana**\n* jamón y piña')],
    });

    await expect(servicio.responder(CTX, 'menú')).resolves.toBe(
      '*Hawaiana*\n- jamón y piña',
    );
  });

  it('ejecuta la herramienta y le devuelve el resultado al modelo', async () => {
    const { servicio, guardadas } = crearServicio({
      respuestas: [
        conHerramienta('r-1', 'obtener_horario'),
        texto('r-2', 'Abrimos a las 4'),
      ],
    });

    await expect(servicio.responder(CTX, 'horario')).resolves.toBe(
      'Abrimos a las 4',
    );
    expect(guardadas).toEqual(['r-2']);
  });

  // La Interactions API solo hereda el historial con previous_interaction_id:
  // sin repetir instrucciones y herramientas, tras una herramienta el modelo
  // respondía como un asistente genérico (4 dic 2026: pidió marca y modelo
  // del vehículo a quien preguntó por "las piezas").
  it('repite instrucciones y herramientas al devolverle el resultado al modelo', async () => {
    const { servicio, llamadas } = crearServicio({
      respuestas: [
        conHerramienta('r-1', 'obtener_cliente_registrado'),
        texto('r-2', 'Hola'),
      ],
    });

    await servicio.responder(CTX, 'precios de las piezas');

    expect(llamadas).toHaveLength(2);
    const [inicial, seguimiento] = llamadas as Array<Record<string, unknown>>;
    expect(seguimiento.system_instruction).toBe(inicial.system_instruction);
    expect(seguimiento.tools).toBe(inicial.tools);
    expect(seguimiento.system_instruction).toContain('Pizzería Horebs');
  });

  it('si la herramienta ya mandó el mensaje, no hay respuesta que enviar', async () => {
    const { servicio } = crearServicio({
      respuestas: [conHerramienta('r-1', 'enviar_catalogo')],
      mandoElMensaje: true,
    });

    await expect(servicio.responder(CTX, 'menú')).resolves.toBeNull();
  });

  it('con la lista ya en pantalla, el modelo recibe el aviso y contesta con texto', async () => {
    const { servicio, llamadas } = crearServicio({
      respuestas: [
        conHerramienta('r-1', 'mostrar_productos'),
        texto('r-2', 'La grande trae 12 porciones 🍕'),
      ],
      mandoElMensaje: 'No se mandó nada: el cliente ya tiene el menú',
    });

    await expect(
      servicio.responder(CTX, 'cuántas posiciones trae la grande'),
    ).resolves.toBe('La grande trae 12 porciones 🍕');
    const seguimiento = llamadas[1] as unknown as {
      input: { result: { text: string }[] };
    };
    expect(seguimiento.input.result[0].text).toContain('ya tiene el menú');
  });

  it('si calcular_pedido ya mandó el resumen, tampoco hay nada que enviar', async () => {
    const { servicio } = crearServicio({
      respuestas: [conHerramienta('r-1', 'calcular_pedido')],
      resultado: null,
    });

    await expect(servicio.responder(CTX, 'listo')).resolves.toBeNull();
  });

  it('al derivar a una persona no pisa la interacción de Gemini', async () => {
    const { servicio, guardadas } = crearServicio({
      respuestas: [
        conHerramienta('r-1', 'derivar_a_humano'),
        texto('r-2', 'Te paso con alguien'),
      ],
    });

    await servicio.responder(CTX, 'quiero hablar con alguien');

    expect(guardadas).toEqual([]);
  });

  it('un número largo que ninguna herramienta devolvió se bloquea y se deriva', async () => {
    const { servicio, derivaciones } = crearServicio({
      respuestas: [texto('r-1', 'Transferí a la cuenta 12345678901234')],
    });

    await expect(servicio.responder(CTX, 'cómo pago')).resolves.toBe(
      MENSAJE_DERIVACION,
    );
    expect(derivaciones).toHaveLength(1);
  });

  it('un precio que no salió de ninguna fuente se bloquea y se deriva (3 dic 2026)', async () => {
    const { servicio, derivaciones } = crearServicio({
      respuestas: [
        texto('r-1', 'La pizza mediana con esos ingredientes es de *$200*.'),
      ],
      mensajes: [{ direccion: 'entrante', texto: 'cuesta $200 el domicilio?' }],
    });

    await expect(servicio.responder(CTX, 'Si cuánto sería')).resolves.toBe(
      MENSAJE_DERIVACION,
    );
    expect(derivaciones).toHaveLength(1);
  });

  it('un precio que ya dijo el bot o el equipo en el chat sí pasa', async () => {
    const { servicio, derivaciones } = crearServicio({
      respuestas: [texto('r-1', '¿Te anoto la Tres Carnes de *$23.000*?')],
      mensajes: [
        {
          direccion: 'saliente_bot',
          texto: 'La Tres Carnes personal: $23.000',
        },
      ],
    });

    await expect(servicio.responder(CTX, 'sí')).resolves.toContain('$23.000');
    expect(derivaciones).toHaveLength(0);
  });

  it('un precio que solo escribió una persona del equipo no cuenta: sale de la base o no sale', async () => {
    const { servicio, derivaciones } = crearServicio({
      respuestas: [texto('r-1', 'El maíz te sale en $5.000.')],
      mensajes: [
        { direccion: 'saliente_humano', texto: 'el maíz te lo cobro a 5 mil' },
      ],
    });

    await servicio.responder(CTX, 'y el maíz?');
    expect(derivaciones).toHaveLength(1);
  });

  it('un precio que devolvió una herramienta en este turno sí pasa', async () => {
    const { servicio, derivaciones } = crearServicio({
      respuestas: [
        conHerramienta('r-1', 'consultar_adicionales'),
        texto('r-2', 'El adicional para mediana vale $9.000.'),
      ],
      resultado: 'Adicionales: Personal $5.000, Mediana $9.000',
    });

    await servicio.responder(CTX, 'cuánto el adicional');
    expect(derivaciones).toHaveLength(0);
  });

  it('un error del modelo se responde con una disculpa y la opción humana', async () => {
    const { servicio } = crearServicio({ respuestas: [new Error('503')] });

    await expect(servicio.responder(CTX, 'hola')).resolves.toContain(
      'Perdón, tuve un problema',
    );
  });

  it('recorta lo que pasa del largo máximo de WhatsApp', async () => {
    const { servicio } = crearServicio({
      respuestas: [texto('r-1', 'a'.repeat(5000))],
    });

    const respuesta = await servicio.responder(CTX, 'hola');

    expect(respuesta).toHaveLength(4096);
    expect(respuesta?.endsWith('…')).toBe(true);
  });

  it('en canales sociales formatea el texto sin asteriscos de Markdown', async () => {
    const ctxMessenger: ContextoHerramienta = {
      canal: 'messenger',
      identificadorExterno: 'psid-1',
      telefono: null,
      conversacionId: 'cv-2',
    };
    const { servicio } = crearServicio({
      respuestas: [texto('r-1', '**Hawaiana**\n* jamón y piña\n*Especial*')],
    });

    await expect(servicio.responder(ctxMessenger, 'menú')).resolves.toBe(
      'Hawaiana\n- jamón y piña\nEspecial',
    );
  });

  it('en canales sociales sin configurar ofrece humano con comillas', async () => {
    const ctxInstagram: ContextoHerramienta = {
      canal: 'instagram',
      identificadorExterno: 'igsid-1',
      telefono: null,
      conversacionId: 'cv-3',
    };
    const { servicio } = crearServicio({ configurado: false });

    await expect(servicio.responder(ctxInstagram, 'hola')).resolves.toContain(
      'escribe "humano"',
    );
  });

  it('envía system_instruction para el canal correspondiente e indica si es inicio', async () => {
    const ctxInstagram: ContextoHerramienta = {
      canal: 'instagram',
      identificadorExterno: 'igsid-1',
      telefono: null,
      conversacionId: 'cv-3',
    };
    const { servicio, llamadas } = crearServicio({
      respuestas: [texto('r-1', 'Hola')],
    });

    await servicio.responder(ctxInstagram, 'hola');

    expect(llamadas[0]?.system_instruction).toContain(
      'Respondés por Instagram Direct',
    );
    expect(llamadas[0]?.system_instruction).toContain(
      'Aviso inicial obligatorio',
    );
  });

  it('si el bot ya le habló al cliente, no se vuelve a presentar aunque la sesión sea nueva', async () => {
    const { servicio, llamadas } = crearServicio({
      respuestas: [texto('r-1', 'Claro')],
      botYaRespondio: true,
    });

    await servicio.responder(CTX, 'y cuánto se demora?');

    expect(llamadas[0]?.system_instruction).not.toContain(
      'Aviso inicial obligatorio',
    );
  });
});
