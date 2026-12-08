import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

export type ClienteIA = {
  id: number;
  nombre: string;
  telefono: string | null;
};

export type ProductoIA = {
  id: number;
  nombre: string;
  tipo: 'unidad' | 'kilo';
  precio: number;
  imagen_url?: string | null;
};

export type CuentaIA = {
  clienteId: number;
  clienteNombre: string;
  totalComprado: number;
  totalAbonado: number;
  saldo: number;
};

export type AbonoIA = {
  monto: number;
  fecha_abono: string;
  clienteNombre: string;
};

export type ContextoNegocioIA = {
  clientes: ClienteIA[];
  productos: ProductoIA[];
  cuentas: CuentaIA[];
  abonos: AbonoIA[];
  totalPorCobrar: number;
  totalCobrado: number;
};

export type ItemPropuestoIA = {
  productoId: number;
  producto: string;
  cantidad: string;
  precio: number;
  imagen_url?: string | null;
};

export type RespuestaAsistenteIA =
  | {
      tipo: 'respuesta';
      texto: string;
      transcripcion?: string | null;
      fuente: 'gemini' | 'local';
    }
  | {
      tipo: 'compra_propuesta';
      texto: string;
      transcripcion?: string | null;
      clienteId: number | null;
      clienteNombre: string | null;
      items: ItemPropuestoIA[];
      total: number;
      fuente: 'gemini' | 'local';
    }
  | {
      tipo: 'producto_propuesto';
      accion: 'crear' | 'actualizar';
      texto: string;
      transcripcion?: string | null;
      productoId: number | null;
      nombre: string;
      tipoVenta: 'unidad' | 'kilo';
      precio: number;
      fuente: 'gemini' | 'local';
    };

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buscarMejorCliente(
  textoNormalizado: string,
  clientes: ClienteIA[]
): ClienteIA | null {
  let mejor: ClienteIA | null = null;
  let mejorPuntaje = 0;

  for (const cliente of clientes) {
    const nombreNorm = normalizar(cliente.nombre);
    if (!nombreNorm) continue;

    if (textoNormalizado.includes(nombreNorm)) {
      const puntaje = nombreNorm.length + 100;
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje;
        mejor = cliente;
      }
      continue;
    }

    const palabras = nombreNorm.split(' ').filter((w) => w.length >= 3);
    for (const palabra of palabras) {
      const regex = new RegExp(`(?:^|\\s)${palabra}(?:$|\\s)`);
      if (regex.test(textoNormalizado)) {
        const puntaje = palabra.length;
        if (puntaje > mejorPuntaje) {
          mejorPuntaje = puntaje;
          mejor = cliente;
        }
      }
    }
  }

  return mejor;
}

function buscarMejorProductoEnSegmento(
  segmento: string,
  productos: ProductoIA[]
): ProductoIA | null {
  const segNorm = normalizar(segmento);
  if (!segNorm) return null;

  let mejor: ProductoIA | null = null;
  let mejorPuntaje = 0;

  for (const producto of productos) {
    const prodNorm = normalizar(producto.nombre);
    if (!prodNorm) continue;

    if (segNorm.includes(prodNorm)) {
      const puntaje = prodNorm.length + 100;
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje;
        mejor = producto;
      }
      continue;
    }

    const palabrasProd = prodNorm.split(' ').filter((w) => w.length >= 2);
    if (palabrasProd.length === 0) continue;

    let coincidencias = 0;
    let peso = 0;
    for (const p of palabrasProd) {
      const regex = new RegExp(`(?:^|\\s)${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      if (regex.test(segNorm)) {
        coincidencias += 1;
        peso += p.length;
      }
    }

    const ratio = coincidencias / palabrasProd.length;
    if (coincidencias > 0 && (ratio >= 0.5 || peso >= 5)) {
      const puntaje = ratio * 40 + peso;
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje;
        mejor = producto;
      }
    }
  }

  return mejor;
}

function extraerCantidadYPrecio(
  segmento: string,
  producto: ProductoIA
): { cantidad: string; precio: number } {
  const seg = normalizar(segmento);

  // Caso: "3 soles de papa" o "5.50 soles"
  const matchSoles = seg.match(/(\d+(?:\.\d+)?)\s*(?:sol|soles|s)\b/);
  if (matchSoles && producto.tipo === 'kilo') {
    const soles = Number(matchSoles[1]);
    if (soles > 0 && producto.precio > 0) {
      const kg = soles / producto.precio;
      const gramos = kg * 1000;
      const texto = gramos >= 1000 ? `${kg.toFixed(2)} kg` : `${Math.round(gramos)} g`;
      return { cantidad: texto, precio: Number(soles.toFixed(2)) };
    }
  }

  // Caso: gramos ("500 g", "250 gramos")
  const matchGramos = seg.match(/(\d+(?:\.\d+)?)\s*(?:g|gr|gramo|gramos)\b/);
  if (matchGramos && producto.tipo === 'kilo') {
    const gramos = Number(matchGramos[1]);
    const kg = gramos / 1000;
    return {
      cantidad: `${Math.round(gramos)} g`,
      precio: Number((kg * producto.precio).toFixed(2)),
    };
  }

  // Caso: "medio kilo" / "cuarto de kilo" / "1/2 kilo"
  if (producto.tipo === 'kilo') {
    if (seg.includes('medio kilo') || seg.includes('1 2 kilo') || seg.includes('0.5 kilo')) {
      return {
        cantidad: '500 g',
        precio: Number((0.5 * producto.precio).toFixed(2)),
      };
    }
    if (seg.includes('cuarto') || seg.includes('1 4 kilo') || seg.includes('0.25 kilo')) {
      return {
        cantidad: '250 g',
        precio: Number((0.25 * producto.precio).toFixed(2)),
      };
    }
    const matchKilo = seg.match(/(\d+(?:\.\d+)?)\s*(?:k|kg|kilo|kilos)\b/);
    if (matchKilo) {
      const kg = Number(matchKilo[1]);
      return {
        cantidad: `${kg} kg`,
        precio: Number((kg * producto.precio).toFixed(2)),
      };
    }
  }

  // Cantidad numérica al inicio del segmento (ej: "2 inca kola", "tres sprite")
  const palabrasNumero: Record<string, number> = {
    un: 1,
    una: 1,
    uno: 1,
    dos: 2,
    tres: 3,
    cuatro: 4,
    cinco: 5,
    seis: 6,
    siete: 7,
    ocho: 8,
    nueve: 9,
    diez: 10,
  };

  let unidades = 1;
  const matchNum = seg.match(/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/);
  if (matchNum) {
    const n = Number(matchNum[1]);
    // Evitar confundir tamaños de botella (3L, 500mL) si el producto los contiene
    const prodNorm = normalizar(producto.nombre);
    if (n > 0 && n <= 50 && !prodNorm.includes(matchNum[1])) {
      unidades = n;
    }
  } else {
    for (const [pal, val] of Object.entries(palabrasNumero)) {
      if (new RegExp(`(?:^|\\s)${pal}(?:\\s|$)`).test(seg)) {
        unidades = val;
        break;
      }
    }
  }

  if (producto.tipo === 'kilo') {
    return {
      cantidad: `${unidades} kg`,
      precio: Number((unidades * producto.precio).toFixed(2)),
    };
  }

  return {
    cantidad: `${unidades} ${unidades === 1 ? 'unidad' : 'unidades'}`,
    precio: Number((unidades * producto.precio).toFixed(2)),
  };
}

/**
 * Motor local inteligente en español peruano (funciona al instante sin configuración).
 */
function responderLocalmente(
  mensaje: string,
  contexto: ContextoNegocioIA
): RespuestaAsistenteIA {
  const norm = normalizar(mensaje);

  // 1. Preguntas de negocio: quién debe más
  if (
    norm.includes('quien') &&
    (norm.includes('debe') || norm.includes('deuda') || norm.includes('mas'))
  ) {
    const conSaldo = [...contexto.cuentas]
      .filter((c) => c.saldo > 0.009)
      .sort((a, b) => b.saldo - a.saldo);

    if (conSaldo.length === 0) {
      return {
        tipo: 'respuesta',
        texto: '¡Excelente noticia! Ningún cliente tiene deudas pendientes en este momento.',
        fuente: 'local',
      };
    }

    const top = conSaldo.slice(0, 5);
    const lineas = top.map(
      (c, i) => `${i + 1}. ${c.clienteNombre}: ${dinero(c.saldo)}`
    );

    return {
      tipo: 'respuesta',
      texto: `Los clientes con mayor saldo pendiente son:\n\n${lineas.join('\n')}\n\nEn total tienes ${dinero(contexto.totalPorCobrar)} por cobrar.`,
      fuente: 'local',
    };
  }

  // 2. Total por cobrar / cuánto me deben
  if (
    norm.includes('por cobrar') ||
    norm.includes('me deben') ||
    (norm.includes('cuanto') && norm.includes('deben'))
  ) {
    const cantidadPend = contexto.cuentas.filter((c) => c.saldo > 0.009).length;
    return {
      tipo: 'respuesta',
      texto: `Actualmente tienes ${dinero(contexto.totalPorCobrar)} por cobrar repartidos en ${cantidadPend} ${
        cantidadPend === 1 ? 'cliente' : 'clientes'
      }.\n\nHasta la fecha ya has cobrado ${dinero(contexto.totalCobrado)}.`,
      fuente: 'local',
    };
  }

  // 3. Cuánto cobré (hoy / semana / total)
  if (
    norm.includes('cobre') ||
    norm.includes('cobrado') ||
    norm.includes('abonos') ||
    norm.includes('ingresos')
  ) {
    const ahora = new Date();
    const esHoy = norm.includes('hoy');
    const esSemana = norm.includes('semana');

    let filtrados = contexto.abonos;
    let periodo = 'en total';

    if (esHoy) {
      periodo = 'hoy';
      filtrados = contexto.abonos.filter((a) => {
        const d = new Date(a.fecha_abono);
        return (
          d.getDate() === ahora.getDate() &&
          d.getMonth() === ahora.getMonth() &&
          d.getFullYear() === ahora.getFullYear()
        );
      });
    } else if (esSemana) {
      periodo = 'en los últimos 7 días';
      const hace7 = ahora.getTime() - 7 * 24 * 60 * 60 * 1000;
      filtrados = contexto.abonos.filter(
        (a) => new Date(a.fecha_abono).getTime() >= hace7
      );
    }

    const suma = filtrados.reduce((acc, a) => acc + Number(a.monto || 0), 0);
    return {
      tipo: 'respuesta',
      texto: `Has cobrado ${dinero(suma)} ${periodo} (${filtrados.length} ${
        filtrados.length === 1 ? 'pago registrado' : 'pagos registrados'
      }).`,
      fuente: 'local',
    };
  }

  // 4. Cuánto debe un cliente específico
  if (norm.includes('cuanto debe') || norm.includes('saldo de')) {
    const cliente = buscarMejorCliente(norm, contexto.clientes);
    if (cliente) {
      const cuenta = contexto.cuentas.find((c) => c.clienteId === cliente.id);
      if (!cuenta || cuenta.saldo <= 0.009) {
        return {
          tipo: 'respuesta',
          texto: `${cliente.nombre} está al día y no tiene saldo pendiente.`,
          fuente: 'local',
        };
      }
      return {
        tipo: 'respuesta',
        texto: `${cliente.nombre} debe actualmente ${dinero(cuenta.saldo)} (compró ${dinero(
          cuenta.totalComprado
        )} y abonó ${dinero(cuenta.totalAbonado)}).`,
        fuente: 'local',
      };
    }
  }

  // 5. Precio de un producto
  if (
    norm.includes('cuanto cuesta') ||
    norm.includes('cuanto esta') ||
    norm.includes('precio')
  ) {
    const prod = buscarMejorProductoEnSegmento(norm, contexto.productos);
    if (prod) {
      return {
        tipo: 'respuesta',
        texto: `${prod.nombre} está a ${dinero(prod.precio)} ${
          prod.tipo === 'kilo' ? 'por kilo' : 'por unidad'
        }.`,
        fuente: 'local',
      };
    }
  }

  // 6. Conteos generales
  if (norm.includes('cuantos productos') || norm.includes('cuantos clientes')) {
    return {
      tipo: 'respuesta',
      texto: `Tienes ${contexto.productos.length} productos en tu catálogo y ${contexto.clientes.length} clientes registrados.`,
      fuente: 'local',
    };
  }

  // 6b. Crear producto nuevo o actualizar precio (ej. "agrega Galleta Oreo a 1.50 por unidad")
  if (
    /(?:agrega|agregar|registra|registrar|crea|crear|anade|añade|nuevo producto|sube|baja|cambia|actualiza)/.test(
      norm
    ) &&
    !norm.includes('llevo') &&
    !norm.includes('compra')
  ) {
    const matchPrecio = mensaje.match(
      /(?:a|en|por|precio|s\/\.?)\s*(\d+(?:[.,]\d+)?)/i
    );
    if (matchPrecio) {
      const precioNum = Number(matchPrecio[1].replace(',', '.'));
      if (Number.isFinite(precioNum) && precioNum > 0) {
        const esKilo = /(?:kilo|kg)\b/i.test(norm);
        const esActualizar = /(?:sube|baja|cambia|actualiza|precio de)/.test(norm);
        const existente = buscarMejorProductoEnSegmento(norm, contexto.productos);

        if (esActualizar && existente) {
          return {
            tipo: 'producto_propuesto',
            accion: 'actualizar',
            texto: `¿Confirmas actualizar el precio de ${existente.nombre} a ${dinero(precioNum)}?`,
            productoId: existente.id,
            nombre: existente.nombre,
            tipoVenta: existente.tipo,
            precio: precioNum,
            fuente: 'local',
          };
        }

        const nombreExtraido = mensaje
          .replace(
            /^(?:por favor\s+)?(?:agrega|agregar|registra|registrar|crea|crear|añade|anade)\s+(?:el\s+|la\s+|un\s+|una\s+)?(?:producto\s+)?/i,
            ''
          )
          .replace(/(?:a|en|por|precio|s\/\.?)\s*\d+(?:[.,]\d+)?.*$/i, '')
          .trim();

        if (nombreExtraido.length >= 2) {
          const nombreBonito =
            nombreExtraido.charAt(0).toUpperCase() + nombreExtraido.slice(1);
          return {
            tipo: 'producto_propuesto',
            accion: 'crear',
            texto: `Preparé este producto nuevo para tu catálogo. Revisa los datos y toca "Guardar producto":`,
            productoId: null,
            nombre: nombreBonito,
            tipoVenta: esKilo ? 'kilo' : 'unidad',
            precio: precioNum,
            fuente: 'local',
          };
        }
      }
    }
  }

  // 7. Intentar detectar una compra en lenguaje natural
  const clienteDetectado = buscarMejorCliente(norm, contexto.clientes);
  const segmentos = mensaje
    .split(/,|\by\b|\bmas\b|\bmás\b|\+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: ItemPropuestoIA[] = [];
  const usados = new Set<number>();

  for (const seg of segmentos) {
    // Quitar el nombre del cliente del segmento para no confundir al buscador de productos
    let segLimpio = seg;
    if (clienteDetectado) {
      for (const parte of clienteDetectado.nombre.split(' ')) {
        if (parte.length >= 3) {
          segLimpio = segLimpio.replace(new RegExp(parte, 'gi'), '');
        }
      }
    }
    const prod = buscarMejorProductoEnSegmento(segLimpio, contexto.productos);
    if (prod && !usados.has(prod.id)) {
      usados.add(prod.id);
      const { cantidad, precio } = extraerCantidadYPrecio(segLimpio, prod);
      items.push({
        productoId: prod.id,
        producto: prod.nombre,
        cantidad,
        precio,
        imagen_url: prod.imagen_url,
      });
    }
  }

  if (items.length > 0) {
    const total = Number(
      items.reduce((acc, item) => acc + item.precio, 0).toFixed(2)
    );
    return {
      tipo: 'compra_propuesta',
      texto: clienteDetectado
        ? `Preparé esta compra para ${clienteDetectado.nombre}. Revisa los productos y toca "Guardar compra":`
        : 'Encontré estos productos. Si deseas guardar la compra, selecciona o escribe también el nombre del cliente:',
      clienteId: clienteDetectado?.id ?? null,
      clienteNombre: clienteDetectado?.nombre ?? null,
      items,
      total,
      fuente: 'local',
    };
  }

  return {
    tipo: 'respuesta',
    texto:
      'Puedo ayudarte con dos cosas:\n\n• Preguntarme por tu negocio (ej. "¿Quién me debe más?", "¿Cuánto cobré esta semana?", "¿Cuánto está el ají amarillo?").\n• Anotar una compra escribiendo natural (ej. "María llevó 2 Inca Kola 3L y medio kilo de papa amarilla").',
    fuente: 'local',
  };
}

function leerArchivoComoBase64(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        resolve(base64);
      };
      reader.onerror = () =>
        reject(new Error('No se pudo leer el archivo de audio'));
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () =>
      reject(new Error('No se pudo abrir el archivo de audio'));
    xhr.responseType = 'blob';
    xhr.open('GET', uri, true);
    xhr.send(null);
  });
}

function construirContextoCompacto(contexto: ContextoNegocioIA) {
  return {
    clientes: contexto.clientes
      .slice(0, 80)
      .map((c) => `${c.id}|${c.nombre}`)
      .join('; '),
    productos: contexto.productos
      .slice(0, 140)
      .map(
        (p) =>
          `${p.id}|${p.nombre}|${p.tipo === 'kilo' ? 'K' : 'U'}|${p.precio}`
      )
      .join('; '),
    cuentas: contexto.cuentas
      .filter((c) => c.saldo > 0.009)
      .slice(0, 40)
      .map((c) => `${c.clienteNombre}:debe=${c.saldo.toFixed(2)}`)
      .join('; '),
    totalPorCobrar: Number(contexto.totalPorCobrar.toFixed(2)),
    totalCobrado: Number(contexto.totalCobrado.toFixed(2)),
  };
}

function mapearRespuestaGemini(
  data: any,
  contexto: ContextoNegocioIA
): RespuestaAsistenteIA | null {
  if (
    !data ||
    (data.tipo !== 'respuesta' &&
      data.tipo !== 'compra_propuesta' &&
      data.tipo !== 'producto_propuesto')
  ) {
    return null;
  }

  const transcripcion = data.transcripcion ? String(data.transcripcion) : null;

  if (data.tipo === 'producto_propuesto' && data.nombre) {
    return {
      tipo: 'producto_propuesto',
      accion: data.accion === 'actualizar' ? 'actualizar' : 'crear',
      texto: String(
        data.texto || 'Revisa los datos del producto antes de guardarlo:'
      ),
      transcripcion,
      productoId: data.productoId ? Number(data.productoId) : null,
      nombre: String(data.nombre).trim(),
      tipoVenta: data.tipoVenta === 'kilo' ? 'kilo' : 'unidad',
      precio: Number(data.precio || 0),
      fuente: 'gemini',
    };
  }

  if (data.tipo === 'compra_propuesta' && Array.isArray(data.items)) {
    const mapaProd = new Map(contexto.productos.map((p) => [p.id, p]));
    const itemsEnriquecidos: ItemPropuestoIA[] = data.items.map((it: any) => ({
      productoId: Number(it.productoId),
      producto: String(it.producto),
      cantidad: String(it.cantidad || '1 unidad'),
      precio: Number(it.precio || 0),
      imagen_url: mapaProd.get(Number(it.productoId))?.imagen_url ?? null,
    }));
    return {
      tipo: 'compra_propuesta',
      texto: String(data.texto || 'Revisa esta compra antes de guardarla:'),
      transcripcion,
      clienteId: data.clienteId ? Number(data.clienteId) : null,
      clienteNombre: data.clienteNombre ? String(data.clienteNombre) : null,
      items: itemsEnriquecidos,
      total: Number(data.total || 0),
      fuente: 'gemini',
    };
  }

  return {
    tipo: 'respuesta',
    texto: String(data.texto || ''),
    transcripcion,
    fuente: 'gemini',
  };
}

function esConsultaRapidaLocal(mensaje: string): boolean {
  const norm = normalizar(mensaje);
  return (
    (norm.includes('quien') && norm.includes('debe')) ||
    norm.includes('por cobrar') ||
    norm.includes('me deben') ||
    norm.includes('cuantos productos') ||
    norm.includes('cuantos clientes') ||
    norm.includes('cobre') ||
    norm.includes('cobrado')
  );
}

/**
 * Envía el mensaje de texto a la Edge Function de Gemini si está desplegada;
 * para preguntas directas responde al instante localmente (< 10 ms)
 * y aplica timeout de 8s para nunca quedar colgado.
 */
export async function consultarAsistenteIA(
  mensaje: string,
  contexto: ContextoNegocioIA
): Promise<RespuestaAsistenteIA> {
  if (esConsultaRapidaLocal(mensaje)) {
    return responderLocalmente(mensaje, contexto);
  }

  try {
    const invocacion = supabase.functions.invoke('asistente-ia', {
      body: { mensaje, contexto: construirContextoCompacto(contexto) },
    });
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 8000)
    );

    const resultado = await Promise.race([invocacion, timeout]);
    if (resultado && !resultado.error) {
      const mapeada = mapearRespuestaGemini(resultado.data, contexto);
      if (mapeada) return mapeada;
    }
  } catch {
    // Respaldo automático al motor local si falla o demora demasiado.
  }

  return responderLocalmente(mensaje, contexto);
}

/**
 * Envía una nota de voz grabada (URI local) a Gemini 2.5 Flash en Supabase Edge Function
 * para escuchar el audio, transcribirlo y responder normalmente.
 */
export async function consultarAsistenteIAAudio(
  audioUri: string,
  contexto: ContextoNegocioIA
): Promise<RespuestaAsistenteIA> {
  let detalleError = '';

  try {
    const uriNormalizada =
      Platform.OS === 'android' &&
      !audioUri.startsWith('file://') &&
      !audioUri.startsWith('content://') &&
      !audioUri.startsWith('http')
        ? `file://${audioUri}`
        : audioUri;

    const audioBase64 = await leerArchivoComoBase64(uriNormalizada);
    if (!audioBase64 || audioBase64.length < 64) {
      throw new Error('La nota de voz salió vacía. Habla al menos 1 segundo.');
    }

    const limpio = uriNormalizada.split('?')[0].toLowerCase();
    const audioMimeType = limpio.endsWith('.wav')
      ? 'audio/wav'
      : limpio.endsWith('.webm')
        ? 'audio/webm'
        : limpio.endsWith('.mp3')
          ? 'audio/mpeg'
          : 'audio/mp4';

    const { data, error } = await supabase.functions.invoke('asistente-ia', {
      body: {
        audioBase64,
        audioMimeType,
        contexto: construirContextoCompacto(contexto),
      },
    });

    if (!error) {
      const mapeada = mapearRespuestaGemini(data, contexto);
      if (mapeada) return mapeada;
      if (data?.error) detalleError = String(data.error);
    } else {
      detalleError = error.message || String(error);
      try {
        const ctxBody = await (error as any)?.context?.json?.();
        if (ctxBody?.error) detalleError = String(ctxBody.error);
      } catch {
        // Ignorar si no hay cuerpo JSON.
      }
    }
  } catch (err: any) {
    detalleError = err?.message || 'Error de conexión';
  }

  const esSaturacion =
    detalleError.includes('503') ||
    detalleError.includes('UNAVAILABLE') ||
    detalleError.includes('high demand') ||
    detalleError.includes('429');

  return {
    tipo: 'respuesta',
    texto: esSaturacion
      ? 'La IA de Google está con mucha demanda justo ahora. Espera 3 segundos y vuelve a intentar.'
      : detalleError
        ? `No se pudo procesar el audio (${detalleError}).`
        : 'No se pudo conectar con la función "asistente-ia" en Supabase.',
    fuente: 'local',
  };
}
