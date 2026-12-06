-- ============================================================================
-- TAMBITOO: Soporte de imágenes para productos (Base de datos + Storage RLS)
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.
-- Es seguro ejecutarlo más de una vez: NO elimina ni modifica datos existentes.
-- ============================================================================

-- 1. Agregar columna opcional imagen_url a la tabla productos
ALTER TABLE public.productos
ADD COLUMN IF NOT EXISTS imagen_url text;

COMMENT ON COLUMN public.productos.imagen_url IS
  'URL pública de la imagen del producto (Supabase Storage o imagen de muestra).';

-- 2. Crear bucket público "productos" en Supabase Storage (límite 5 MB por foto)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'productos',
  'productos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Políticas de Storage (RLS) para el bucket "productos"
--    Cada usuario autenticado guarda sus fotos dentro de su propia carpeta: {auth.uid()}/...

-- Permitir ver las imágenes del bucket "productos"
DROP POLICY IF EXISTS "Ver imagenes de productos" ON storage.objects;
CREATE POLICY "Ver imagenes de productos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'productos');

-- Permitir subir imágenes solo en la carpeta propia del usuario autenticado
DROP POLICY IF EXISTS "Subir imagenes de productos" ON storage.objects;
CREATE POLICY "Subir imagenes de productos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'productos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Permitir actualizar imágenes propias
DROP POLICY IF EXISTS "Actualizar imagenes de productos" ON storage.objects;
CREATE POLICY "Actualizar imagenes de productos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'productos'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'productos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Permitir eliminar imágenes propias
DROP POLICY IF EXISTS "Eliminar imagenes de productos" ON storage.objects;
CREATE POLICY "Eliminar imagenes de productos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'productos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
