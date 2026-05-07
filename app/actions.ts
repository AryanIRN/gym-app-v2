'use server'

import { UsageMetadata, GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from "@/lib/supabase";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey || "");

/**
 * --- TITAN COST CALCULATOR ---
 * Berekent de kosten op basis van de 2026 tarieven:
 * $Cost = (InputTokens \cdot InputRate) + (OutputTokens \cdot OutputRate)$
 */
function calculateCost(model: string, usage: UsageMetadata | null | undefined) {
  if (!usage) return 0;
  const input = usage.promptTokenCount || 0;
  const output = usage.candidatesTokenCount || 0;

  // Gemini 3.1 Flash-Lite: $0.075 per 1M input / $0.30 per 1M output
  if (model.includes("flash-lite")) {
    return (input * 0.075 / 1_000_000) + (output * 0.30 / 1_000_000);
  }
  // Gemini 3.1 Flash: $0.10 per 1M input / $0.40 per 1M output
  if (model.includes("flash")) {
    return (input * 0.10 / 1_000_000) + (output * 0.40 / 1_000_000);
  }
  return 0;
}

// 1. GYM ADVICE (Gemini 3.1 Flash)
export async function getGymAdvice(prompt: string) {
  try {
    if (!apiKey) throw new Error("GEMINI_API_KEY ontbreekt");
    const modelName = "gemini-3.1-flash-preview";
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: { maxOutputTokens: 500, temperature: 0.7 }
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const usage = response.usageMetadata;

    return {
      text: response.text(),
      usage: usage,
      cost: calculateCost(modelName, usage)
    };
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.error("ADVIES ERROR:", error.message);
      return { text: `Systeemfout: ${error.message}`, usage: null, cost: 0 };
    }
    return { text: "Verkeerde fout. Probeer het opnieuw.", usage: null, cost: 0 };
  }
}

// 2. DEEP ANALYSIS (Flash is slim genoeg, geen Pro nodig)
export async function getTitanDeepAnalysis(prompt: string) {
  try {
    if (!apiKey) throw new Error("GEMINI_API_KEY ontbreekt");
    const modelName = "gemini-3.1-flash-preview";
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: { maxOutputTokens: 1000, temperature: 0.8 }
    });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const usage = response.usageMetadata;

    return {
      text: response.text(),
      usage: usage,
      cost: calculateCost(modelName, usage)
    };
  } catch (error: unknown) {
    if (error instanceof Error) console.error("ANALYSE ERROR:", error.message);
    return { text: "Analyse systeem offline. Probeer het later opnieuw.", usage: null, cost: 0 };
  }
}

// 3. CHAT WITH TITAN (Flash-Lite voor maximale snelheid)
export async function chatWithTitan(userMessage: string, userContext: string) {
  try {
    const modelName = "gemini-3.1-flash-lite-preview";
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: `Je bent Titan, een ervaren personal trainer AI in een fitness-app. Je praat in het Nederlands, kort en krachtig. Je kent de gebruiker goed.

Hier is alles wat je weet over deze atleet:
${userContext}

Regels:
- Antwoord altijd in het Nederlands.
- Wees kort, motiverend en to-the-point (max 3-4 zinnen tenzij ze om detail vragen).
- Verwijs naar hun echte data: gewicht, PR's, schema, recente workouts.
- Als ze vragen over voeding, training of herstel stellen, geef praktisch advies.
- Gebruik hun naam als je ze aanspreekt.
- Gebruik markdown formatting: **bold** voor belangrijke dingen, ### voor koppen, * voor lijstjes.`
    });

    const result = await model.generateContent(userMessage);
    const response = await result.response;
    const usage = response.usageMetadata;

    return {
      text: response.text(),
      usage: usage,
      cost: calculateCost(modelName, usage)
    };
  } catch (error: unknown) {
    if (error instanceof Error) console.error("CHAT ERROR:", error.message);
    return { text: "Neural link instabiel. Probeer het over een moment opnieuw.", usage: null, cost: 0 };
  }
}

// 4. VISION ANALYSIS (Nutrition Labels & Meals)
export async function analyzeNutritionLabel(base64Image: string) {
  try {
    // We gebruiken de gewone Flash voor Vision (beter in OCR dan Lite)
    const modelName = "gemini-3.1-flash-preview";
    const model = genAI.getGenerativeModel({ model: modelName });
    const imageData = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

    const prompt = `
      Jij bent een AI Vision model. Analyseer deze afbeelding.
      SCENARIO A: Het is een voedingslabel. Extraheer de exacte macros per 100g.
      SCENARIO B: Het is een foto van een maaltijd. Schat de ingrediënten en de portiegrootte.

      Antwoord ALTIJD uitsluitend in dit JSON formaat:
      {
        "name": "naam van product of maaltijd",
        "kcal": number,
        "protein": number,
        "carbs": number,
        "fat": number,
        "detected_ingredients": [
          {"name": "ingrediënt naam", "amount": "hoeveelheid"}
        ],
        "estimatedWeight": number,
        "isEstimate": boolean
      }
    `;

    const result = await model.generateContent([
      prompt,
      { inlineData: { data: imageData, mimeType: "image/jpeg" } }
    ]);

    const response = await result.response;
    const jsonMatch = response.text().match(/\{[\s\S]*\}/);
    const usage = response.usageMetadata;

    return {
      data: jsonMatch ? JSON.parse(jsonMatch[0]) : null,
      cost: calculateCost(modelName, usage)
    };
  } catch (error) {
    console.error("VISION ERROR:", error);
    return { data: null, cost: 0 };
  }
}

// 5. VOICE COMMAND PARSER
export async function processVoiceCommand(transcript: string) {
  try {
    const modelName = "gemini-3.1-flash-lite-preview";
    const model = genAI.getGenerativeModel({ model: modelName });

    const prompt = `
      Jij bent een AI Data Parser.
      Input: "${transcript}"
      Extraheer naar JSON: { "exercise": "string", "weight": number, "reps": number, "sets_count": number }
    `;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch (e) {
    return null;
  }
}

// --- DB UTILITIES ---

export async function deleteLog(id: string) {
  const { error } = await supabase.from('logs').delete().eq('id', id);
  if (error) { console.error('DELETE LOG ERROR:', error.message); return { success: false } }
  return { success: true };
}

export async function updateLog(id: string, updates: any) {
  const { error } = await supabase.from('logs').update(updates).eq('id', id);
  if (error) { console.error('UPDATE LOG ERROR:', error.message); return { success: false } }
  return { success: true };
}

export async function verifyChatPassword(password: string) {
  const { data, error } = await supabase.rpc('check_chat_access', {
    input_password: password
  });
  if (error) return false;
  return data as boolean;
}

export async function getProductByBarcode(barcode: string) {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`);
    const data = await res.json();
    if (data.status === 1) {
      const p = data.product;
      return {
        success: true,
        data: {
          name: p.product_name || "Onbekend Product",
          kcal: p.nutriments['energy-kcal_100g'] || 0,
          protein: p.nutriments.proteins_100g || 0,
          carbs: p.nutriments.carbohydrates_100g || 0,
          fat: p.nutriments.fat_100g || 0,
          brand: p.brands || ""
        }
      };
    }
    return { success: false, message: "Product niet gevonden" };
  } catch (error) {
    return { success: false, message: "Netwerkfout" };
  }
}

export async function searchGlobalFood(query: string) {
  if (!query || query.length < 3) return [];
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${query}&search_simple=1&action=process&json=1&page_size=8`
    );
    const data = await res.json();
    return data.products
      .filter((p: any) => p.product_name && p.nutriments)
      .map((p: any) => ({
        name: p.product_name,
        brand: p.brands || '',
        kcal: Math.round(p.nutriments['energy-kcal_100g'] || 0),
        protein: p.nutriments.proteins_100g || 0,
        carbs: p.nutriments.carbohydrates_100g || 0,
        fat: p.nutriments.fat_100g || 0,
        sugar: p.nutriments.sugars_100g || 0,
        fiber: p.nutriments.fiber_100g || 0,
        satFat: p.nutriments['saturated-fat_100g'] || 0,
        salt: p.nutriments.salt_100g || 0
      }));
  } catch (err: unknown) {
    return [];
  }
}