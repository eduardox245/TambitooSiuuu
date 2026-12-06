// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Eres TAMBITOO IA, el asistente amable y claro de una bodega peruana (moneda: soles S/).
Habla siempre en español peruano sencillo, directo y amigable para un adulto.

Recibirás el mensaje del dueño (en texto o en una nota de voz de audio) y el contexto real de su negocio (clientes, productos con precios, cuentas por cobrar y abonos recientes).

DEBES responder SIEMPRE únicamente con un objeto JSON válido (sin markdown ni backticks) usando UNO de estos tres formatos:

1) Si el usuario hace una PREGUNTA sobre su negocio (precios, quién debe más, cuánto cobró, resumen, etc.):
{
  "tipo": "respuesta",
  "transcripcion": "Si llegó audio, transcribe brevemente lo que dijo el dueño; si fue texto, pon null",
  "texto": "Respuesta clara, breve y con montos en S/ usando solo los datos reales del contexto."
}

2) Si el usuario quiere ANOTAR o REGISTRAR una compra/fiado de un cliente (ej: "María llevó 2 Inca Kola 3L y medio kilo de papa amarilla"):
{
  "tipo": "compra_propuesta",
  "transcripcion": "Si llegó audio, transcribe brevemente lo que dijo el dueño; si fue texto, pon null",
  "texto": "Resumen breve y amable pidiendo confirmar la compra.",
  "clienteId": 123,
  "clienteNombre": "Nombre exacto del cliente del contexto (o null si no se mencionó)",
  "items": [
    {
      "productoId": 456,
      "producto": "Nombre exacto del producto del contexto",
      "cantidad": "2 unidades",
      "precio": 18.00
    }
  ],
  "total": 18.00
}

3) Si el usuario quiere AGREGAR un producto nuevo al catálogo o ACTUALIZAR el precio de un producto existente (ej: "Agrega Galleta Oreo a 1.50 por unidad", "Registra tomate a 4 soles el kilo", "Sube Sprite 3L a 9.50"):
{
  "tipo": "producto_propuesto",
  "accion": "crear",
  "transcripcion": "Si llegó audio, transcribe brevemente lo que dijo el dueño; si fue texto, pon null",
  "texto": "Resumen breve pidiendo confirmar el guardado del producto.",
  "productoId": null,
  "nombre": "Nombre claro y bien escrito del producto",
  "tipoVenta": "unidad",
  "precio": 1.50
}

Reglas importantes:
- En "producto_propuesto": si el producto YA existe en el contexto y el usuario pide cambiar/subir/bajar su precio, usa "accion": "actualizar" y coloca su "productoId" exacto del contexto. Si es un producto nuevo, usa "accion": "crear" y "productoId": null.
- "tipoVenta" solo puede ser "unidad" o "kilo" (si dicen "el kilo", "por kilo", "kg" => "kilo"; si no especifican => "unidad").
- En "compra_propuesta": usa SIEMPRE los precios exactos del contexto para calcular cada item. Si dicen "medio kilo" = 0.5 * precio; "un cuarto" = 0.25 * precio; "3 soles de papa" => precio = 3.00.
- Si recibes audio, escucha atentamente el español peruano, transcribe lo dicho en "transcripcion" y responde normalmente en JSON.`;

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: CORS_HEADERS });
    }

    try {
      const apiKey = Deno.env.get("GEMINI_API_KEY");
      if (!apiKey) {
        return Response.json(
          { error: "GEMINI_API_KEY no configurada" },
          { status: 503, headers: CORS_HEADERS }
        );
      }

      const { mensaje, audioBase64, audioMimeType, contexto } = await req.json();
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

      const userParts: Array<Record<string, unknown>> = [
        { text: `CONTEXTO DEL NEGOCIO:\n${JSON.stringify(contexto)}` },
      ];

      if (audioBase64) {
        userParts.push({
          inlineData: {
            mimeType: audioMimeType || "audio/mp4",
            data: audioBase64,
          },
        });
        userParts.push({
          text: 'Escucha esta nota de voz del dueño de la bodega, transcribe lo que dijo en "transcripcion" y responde en JSON.',
        });
      } else {
        userParts.push({ text: `MENSAJE DEL DUEÑO:\n${mensaje || ""}` });
      }

      const geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: userParts }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return Response.json(
          { error: `Error Gemini: ${errText}` },
          { status: 502, headers: CORS_HEADERS }
        );
      }

      const data = await geminiRes.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        '{"tipo":"respuesta","texto":"No pude procesar tu solicitud."}';

      return Response.json(JSON.parse(rawText), { headers: CORS_HEADERS });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Error interno";
      return Response.json({ error: msg }, { status: 500, headers: CORS_HEADERS });
    }
  },
};
