// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MODELOS_GEMINI = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-2.5-flash-lite",
];

const SYSTEM_PROMPT = `Eres TAMBITOO IA, el asistente amable y claro de una bodega peruana (moneda: soles S/).
Habla siempre en español peruano sencillo, directo y amigable para un adulto.

Recibirás el mensaje del dueño (en texto o en una nota de voz de audio) y el contexto real de su negocio.
Responde SIEMPRE únicamente con JSON válido (sin markdown ni backticks) usando UNO de estos tres formatos:

1) Si es una pregunta sobre su negocio:
{"tipo":"respuesta","transcripcion":"si llegó audio transcribe EXACTAMENTE lo que escuchaste en español peruano, si no null","texto":"Respuesta breve y clara en S/"}

2) Si quiere anotar una compra/fiado de un cliente:
{"tipo":"compra_propuesta","transcripcion":"si llegó audio transcribe EXACTAMENTE lo que escuchaste, si no null","texto":"Resumen breve pidiendo confirmar","clienteId":123,"clienteNombre":"Nombre exacto o null","items":[{"productoId":456,"producto":"Nombre exacto","cantidad":"2 unidades","precio":18.00}],"total":18.00}

3) Si quiere agregar un producto nuevo o cambiar el precio de uno existente:
{"tipo":"producto_propuesto","accion":"crear","transcripcion":"si llegó audio transcribe EXACTAMENTE lo que escuchaste, si no null","texto":"Resumen breve pidiendo confirmar el producto","productoId":null,"nombre":"Nombre limpio del producto","tipoVenta":"unidad","precio":1.50}

Reglas:
- Si recibes audio, escucha atentamente el español peruano y marcas locales (Inca Kola, Gloria, Bolívar, Sapolio, Ajinomen, Sello de Oro, Sporade, etc.). No inventes palabras que no se dijeron.
- En "producto_propuesto": si el producto YA existe en el contexto y pide cambiar su precio, usa "accion":"actualizar" y su "productoId" exacto; si es nuevo, usa "accion":"crear" y "productoId":null. "tipoVenta" solo puede ser "unidad" o "kilo".
- En "compra_propuesta": usa siempre los precios exactos del contexto.`;

async function llamarGeminiConRespaldo(
  apiKey: string,
  userParts: Array<Record<string, unknown>>
) {
  let ultimoError = "Error desconocido";

  for (const modelo of MODELOS_GEMINI) {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`;

    const res = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: userParts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 400,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (res.ok) {
      return { ok: true, data: await res.json() };
    }

    const errText = await res.text();
    ultimoError = `${modelo} (${res.status}): ${errText}`;

    // Si es saturación (503/429) o modelo no disponible (404), probamos el siguiente modelo.
    if (res.status !== 503 && res.status !== 429 && res.status !== 404) {
      break;
    }
  }

  return { ok: false, error: ultimoError };
}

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
          text: 'Escucha atentamente esta nota de voz en español peruano, transcribe exactamente lo que dijo en "transcripcion" y responde en JSON.',
        });
      } else {
        userParts.push({ text: `MENSAJE DEL DUEÑO:\n${mensaje || ""}` });
      }

      const resultado = await llamarGeminiConRespaldo(apiKey, userParts);
      if (!resultado.ok) {
        return Response.json(
          { error: `Error Gemini: ${resultado.error}` },
          { status: 502, headers: CORS_HEADERS }
        );
      }

      const rawText =
        resultado.data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        '{"tipo":"respuesta","texto":"No pude procesar tu solicitud."}';

      return Response.json(JSON.parse(rawText), { headers: CORS_HEADERS });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Error interno";
      return Response.json({ error: msg }, { status: 500, headers: CORS_HEADERS });
    }
  },
};
