import { ImageSource } from 'expo-image';
import { supabase } from '@/lib/supabase';

export const PRODUCT_IMAGES_BUCKET = 'productos';
export const AI_IMAGE_PREFIX = 'ia:';

export type SampleProductImage = {
  id: string;
  key: string;
  label: string;
  source: ImageSource;
  keywords: string[];
};

export const SAMPLE_PRODUCT_IMAGES: SampleProductImage[] = [
  {
    id: 'arroz',
    key: 'ia:arroz',
    label: 'Arroz y granos',
    source: require('../../assets/images/productos/arroz.jpg'),
    keywords: [
      'arroz', 'lenteja', 'frejol', 'frijol', 'quinua', 'avena',
      'menestra', 'trigo', 'fideo', 'pasta', 'tallarin', 'maiz', 'cancha',
    ],
  },
  {
    id: 'azucar',
    key: 'ia:azucar',
    label: 'Azúcar y harina',
    source: require('../../assets/images/productos/azucar.jpg'),
    keywords: ['azucar', 'sal', 'harina', 'maicena', 'cafe', 'cacao', 'te', 'milo', 'cocoa'],
  },
  {
    id: 'bebidas',
    key: 'ia:bebidas',
    label: 'Bebidas y gaseosas',
    source: require('../../assets/images/productos/bebidas.jpg'),
    keywords: [
      'gaseosa', 'cola', 'inca', 'coca', 'agua', 'jugo', 'bebida',
      'cerveza', 'refresco', 'frugos', 'chicha', 'pepsi', 'sprite', 'fanta', 'cifrut',
    ],
  },
  {
    id: 'lacteos',
    key: 'ia:lacteos',
    label: 'Leche y lácteos',
    source: require('../../assets/images/productos/lacteos.jpg'),
    keywords: ['leche', 'yogurt', 'yogur', 'queso', 'mantequilla', 'crema', 'gloria', 'laive'],
  },
  {
    id: 'pan',
    key: 'ia:pan',
    label: 'Pan y galletas',
    source: require('../../assets/images/productos/pan.jpg'),
    keywords: [
      'pan', 'galleta', 'bizcocho', 'tostada', 'queque', 'paneton',
      'pastel', 'chocolate', 'dulce', 'caramelo', 'wafer', 'snack', 'chizito', 'papitas',
    ],
  },
  {
    id: 'huevos',
    key: 'ia:huevos',
    label: 'Huevos',
    source: require('../../assets/images/productos/huevos.jpg'),
    keywords: ['huevo', 'huevos'],
  },
  {
    id: 'aceite',
    key: 'ia:aceite',
    label: 'Aceite y salsas',
    source: require('../../assets/images/productos/aceite.jpg'),
    keywords: [
      'aceite', 'vinagre', 'sillao', 'salsa', 'mayonesa',
      'ketchup', 'mostaza', 'atun', 'conserva', 'filete',
    ],
  },
  {
    id: 'frutas',
    key: 'ia:frutas',
    label: 'Frutas y verduras',
    source: require('../../assets/images/productos/frutas.jpg'),
    keywords: [
      'papa', 'cebolla', 'tomate', 'limon', 'zanahoria', 'lechuga', 'verdura',
      'fruta', 'manzana', 'platano', 'naranja', 'palta', 'ajo', 'camote', 'yuca',
      'mandarina', 'uva', 'pera', 'aji', 'rocoto', 'choclo', 'arveja',
    ],
  },
  {
    id: 'carnes',
    key: 'ia:carnes',
    label: 'Pollo y carnes',
    source: require('../../assets/images/productos/carnes.jpg'),
    keywords: [
      'pollo', 'carne', 'pescado', 'jamon', 'hotdog',
      'salchicha', 'chorizo', 'cerdo', 'res', 'jamonada', 'mortadela',
    ],
  },
  {
    id: 'limpieza',
    key: 'ia:limpieza',
    label: 'Limpieza y hogar',
    source: require('../../assets/images/productos/limpieza.jpg'),
    keywords: [
      'jabon', 'detergente', 'lejia', 'papel', 'shampoo', 'champu',
      'pasta dental', 'cepillo', 'limpieza', 'suavizante', 'escoba',
      'lavavajilla', 'ayudin', 'ace', 'bolivar', 'opal', 'higienico', 'toalla',
    ],
  },
  {
    id: 'abarrotes',
    key: 'ia:abarrotes',
    label: 'Abarrotes general',
    source: require('../../assets/images/productos/abarrotes.jpg'),
    keywords: [],
  },
];

const MAPA_IMAGENES_IA = new Map<string, ImageSource>(
  SAMPLE_PRODUCT_IMAGES.map((item) => [item.key, item.source])
);

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function coincidePalabra(textoNormalizado: string, keyword: string): boolean {
  const kw = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${kw}(?:$|\\s|s\\b)`, 'i').test(textoNormalizado);
}

/**
 * Devuelve la clave de imagen IA (`ia:...`) acorde al nombre del producto
 * usando coincidencia por palabra completa para evitar falsos positivos.
 */
export function sugerirImagenMuestra(nombreProducto: string): string {
  const normalizado = normalizarTexto(nombreProducto);

  for (const muestra of SAMPLE_PRODUCT_IMAGES) {
    if (muestra.keywords.some((kw) => coincidePalabra(normalizado, kw))) {
      return muestra.key;
    }
  }

  return SAMPLE_PRODUCT_IMAGES[SAMPLE_PRODUCT_IMAGES.length - 1].key;
}

/**
 * Resuelve cualquier referencia de imagen a un `ImageSource` válido para `expo-image`:
 * - Claves IA locales (`ia:arroz`, etc.)
 * - URLs remotas (`https://...`) o URIs locales (`file://...`)
 * - Si no hay imagen guardada y se pasa `productName`, devuelve automáticamente
 *   la imagen IA que mejor coincide con el nombre del producto.
 */
export function resolverFuenteImagenProducto(
  uri?: string | null
): ImageSource | null {
  const limpio = uri?.trim();

  if (limpio) {
    if (limpio.startsWith(AI_IMAGE_PREFIX)) {
      return MAPA_IMAGENES_IA.get(limpio) ?? null;
    }
    return { uri: limpio };
  }

  return null;
}

/**
 * Determina si una URI es un archivo local del dispositivo que debe subirse a Supabase Storage.
 */
export function esUriLocal(uri: string): boolean {
  return (
    !uri.startsWith(AI_IMAGE_PREFIX) &&
    !uri.startsWith('http://') &&
    !uri.startsWith('https://')
  );
}

function obtenerExtensionYTipo(uri: string, mimeType?: string | null): {
  ext: string;
  contentType: string;
} {
  if (mimeType) {
    if (mimeType.includes('png')) return { ext: 'png', contentType: 'image/png' };
    if (mimeType.includes('webp')) return { ext: 'webp', contentType: 'image/webp' };
    if (mimeType.includes('heic')) return { ext: 'heic', contentType: 'image/heic' };
    if (mimeType.includes('heif')) return { ext: 'heif', contentType: 'image/heif' };
  }

  const limpio = uri.split('?')[0].toLowerCase();
  if (limpio.endsWith('.png')) return { ext: 'png', contentType: 'image/png' };
  if (limpio.endsWith('.webp')) return { ext: 'webp', contentType: 'image/webp' };

  return { ext: 'jpg', contentType: 'image/jpeg' };
}

/**
 * Sube una foto local al bucket "productos" en Supabase Storage
 * dentro de la carpeta del usuario ({userId}/...) y devuelve la URL pública.
 */
export async function subirImagenProducto(
  localUri: string,
  userId: string,
  mimeType?: string | null
): Promise<string> {
  const respuesta = await fetch(localUri);
  const arrayBuffer = await respuesta.arrayBuffer();

  const { ext, contentType } = obtenerExtensionYTipo(localUri, mimeType);
  const aleatorio = Math.random().toString(36).slice(2, 8);
  const ruta = `${userId}/producto-${Date.now()}-${aleatorio}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(ruta, arrayBuffer, {
      contentType,
      upsert: true,
    });

  if (uploadError) {
    const mensaje = uploadError.message || '';
    if (mensaje.toLowerCase().includes('bucket') || mensaje.toLowerCase().includes('not found')) {
      throw new Error(
        'No se encontró el bucket "productos" en Supabase Storage. Ejecuta el script supabase/productos_imagenes.sql en tu proyecto.'
      );
    }
    throw new Error(`No se pudo subir la foto: ${mensaje}`);
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(ruta);

  return data.publicUrl;
}

/**
 * Intenta eliminar una foto antigua de Supabase Storage si pertenece al usuario actual.
 */
export async function eliminarImagenStorageSiAplica(
  imageUrl: string | null | undefined,
  userId: string
): Promise<void> {
  if (!imageUrl || imageUrl.startsWith(AI_IMAGE_PREFIX)) return;

  const marcador = `/object/public/${PRODUCT_IMAGES_BUCKET}/`;
  const indice = imageUrl.indexOf(marcador);
  if (indice === -1) return;

  const rutaRelativa = decodeURIComponent(
    imageUrl.slice(indice + marcador.length).split('?')[0]
  );

  if (!rutaRelativa.startsWith(`${userId}/`)) return;

  try {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([rutaRelativa]);
  } catch {
    // Limpieza silenciosa para no interrumpir la experiencia del usuario.
  }
}
