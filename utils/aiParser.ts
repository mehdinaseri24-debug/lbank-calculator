import { GoogleGenAI } from "@google/genai";
import { ParsedSignal } from "./parser";

export interface AiParsedSignal extends ParsedSignal {
  sources?: { title: string; uri: string }[];
  error?: string;
}

export const parseSignalWithAi = async (text: string, imageBase64?: string): Promise<AiParsedSignal | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const parts: any[] = [
      {
        text: `You are an expert crypto signal parser. Analyze the provided text and/or image (screenshot of a signal).
        
        Signal Text:
        """
        ${text}
        """

        Rules:
        1. Extract Symbol (Trading Pair, e.g., BTC/USDT, ETH-PERP), Entry Price, Stop Loss (SL), TP1, TP2, and Leverage.
        2. Priority: If data exists in the text, use it. If the Entry Price is MISSING in the text, you MUST extract it from the image.
        3. IMAGE ANALYSIS (CRITICAL): If the Entry Price is not explicitly stated in the text, look at the image. The image is likely a chart screenshot. The Entry Price is the "Current Price" or "Market Price" shown on the chart. 
           - It is usually the number highlighted in a colored box (Green or Red) on the vertical Y-axis.
           - Or it is the large bold number displayed at the top or center of the screen.
           - If multiple prices are visible, prefer the one that indicates the current market price (often highlighted).
        4. If a URL is provided and entry is missing, the system will use Google Search (handled via tools).
        5. Remove commas from numbers.
        6. Return a valid JSON object with keys: "symbol", "entry", "sl", "tp", "tp2", "leverage".
        7. IMPORTANT: Return all numeric values as STRINGS to preserve exact formatting (e.g., "0.004180" instead of 0.00418). Do not truncate decimals.
        8. Do NOT use Markdown code blocks. Just raw JSON.`
      }
    ];

    // Add image to parts if available
    if (imageBase64) {
      // Extract the base64 data part if it contains the header (e.g., "data:image/png;base64,...")
      const base64Data = imageBase64.split(',')[1] || imageBase64;
      
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg', // Assuming jpeg/png, Gemini handles standard formats well
          data: base64Data
        }
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Multimodal model
      contents: [
        {
          role: "user",
          parts: parts,
        },
      ],
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    let jsonString = response.text || "{}";
    jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();
    
    let data: any = {};
    try {
      const match = jsonString.match(/\{[\s\S]*\}/);
      if (match) {
        data = JSON.parse(match[0]);
      } else {
         data = JSON.parse(jsonString);
      }
    } catch (e) {
      console.warn("JSON Parse warning:", e);
    }

    const sources: { title: string; uri: string }[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web?.uri) {
          sources.push({
            title: chunk.web.title || "Source",
            uri: chunk.web.uri
          });
        }
      });
    }

    return {
      symbol: data.symbol ? String(data.symbol).toUpperCase() : undefined,
      entry: data.entry ? String(data.entry) : undefined,
      sl: data.sl ? String(data.sl) : undefined,
      tp: data.tp ? String(data.tp) : undefined,
      tp2: data.tp2 ? String(data.tp2) : undefined,
      leverage: data.leverage ? String(data.leverage) : undefined,
      sources: sources.length > 0 ? sources : undefined
    };

  } catch (error: any) {
    // Check for quota limits (429) to avoid noisy console errors and overlays
    const errorMsg = error?.message?.toLowerCase() || '';
    const isQuota = 
      error?.status === 429 || 
      error?.error?.code === 429 || 
      errorMsg.includes('429') ||
      errorMsg.includes('resource_exhausted') ||
      errorMsg.includes('quota') || // Catches "user has exceeded quota"
      JSON.stringify(error).includes('RESOURCE_EXHAUSTED');

    if (isQuota) {
      console.warn("AI Quota Exceeded (Suppressed).");
      // Return a special error object instead of throwing to prevent global error overlays
      return { error: 'QUOTA_EXCEEDED' };
    }

    console.error("AI Parsing Error:", error);
    throw error; // Rethrow other errors
  }
};