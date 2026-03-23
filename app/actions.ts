'use server'

import { GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from "@/lib/supabase";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey || "");

// --- TITAN COST CALCULATOR ---
function calculateCost(model: string, usage: any) {
  if (!usage) return 0;
  const input = usage.promptTokenCount || 0;
  const output = usage.candidatesTokenCount || 0;

  // Gemini 3 Flash Preview: $0.50 per 1M input / $3.00 per 1M output
  if (model === "gemini-3-flash-lite") {
    return (input * 0.50 / 1_000_000) + (output * 3.00 / 1_000_000);
  }
  // Gemini 2.0 Flash: $0.10 per 1M input / $0.40 per 1M output
  if (model === "gemini-2.5-flash") {
    return (input * 0.10 / 1_000_000) + (output * 0.40 / 1_000_000);
  }
  // Gemini 2.0 Flash-Lite: $0.075 per 1M input / $0.30 per 1M output
  if (model === "gemini-2.5-flash-lite") {
    return (input * 0.075 / 1_000_000) + (output * 0.30 / 1_000_000);
  }
  return 0;
}

export async function getGymAdvice(prompt: string) {
  try {
    if (!apiKey) throw new Error("GEMINI_API_KEY ontbreekt");
    const modelName = "gemini-2.5-flash";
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
  } catch (error: any) {
    console.error("TITAN ADVICE ERROR:", error.message);
    return { text: `Systeemfout: ${error.message}`, usage: null, cost: 0 };
  }
}

// --- TITAN PREDICTOR (NU OP DE SNELLE FLASH-LITE) ---
export async function getTitanDeepAnalysis(prompt: string) {
  try {
    const modelName = "gemini-2.5-flash-lite"; // Switched to Lite for speed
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
  } catch (error: any) {
    console.error("TITAN DEEP ERROR:", error.message);
    return { text: "Analyse systeem offline. Check terminal.", usage: null, cost: 0 };
  }
}

export async function chatWithTitan(userMessage: string, historySummary: string) {
  try {
    const modelName = "gemini-3-flash-lite";
    const model = genAI.getGenerativeModel({ model: modelName });
    const prompt = `Jij bent TITAN AI. Context: ${historySummary}. Vraag: ${userMessage}.`;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const usage = response.usageMetadata;

    return {
      text: response.text(),
      usage: usage,
      cost: calculateCost(modelName, usage)
    };
  } catch (error: any) {
    console.error("TITAN CHAT ERROR:", error.message);
    return { text: "Chat offline. Check terminal.", usage: null, cost: 0 };
  }
}

export async function deleteLog(id: string) {
  await supabase.from('logs').delete().eq('id', id);
  return { success: true };
}

export async function updateLog(id: string, updates: any) {
  await supabase.from('logs').update(updates).eq('id', id);
  return { success: true };
}

export async function verifyChatPassword(password: string) {
  const { data, error } = await supabase.rpc('check_chat_access', { 
    input_password: password 
  });

  if (error) {
    console.error("Auth error:", error);
    return false;
  }
  
  return data as boolean;
}

export async function analyzeNutritionLabel(base64Image: string) {
  try {
    const modelName = "gemini-2.5-flash-lite"; 
    const model = genAI.getGenerativeModel({ model: modelName });
    const imageData = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

    const prompt = `
      Jij bent TITAN AI Vision. Analyseer deze afbeelding.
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
          {"name": "ingrediënt naam", "amount": "geschat gewicht/hoeveelheid"},
          {"name": "ingrediënt naam", "amount": "geschat gewicht/hoeveelheid"}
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



export async function processVoiceCommand(transcript: string) {
  try {
    const genAI = new (require("@google/generative-ai").GoogleGenerativeAI)(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

    const prompt = `
      Jij bent TITAN AI, een fitness data parser.
      Input: "${transcript}"
      Extraheer de volgende informatie:
      1. exercise: de naam van de oefening
      2. weight: het gewicht in kg (als getal)
      3. reps: het aantal herhalingen (als getal)
      4. sets_count: hoe vaak deze set herhaald moet worden (bijv "3 sets" -> 3). Standaard is 1.

      Antwoord uitsluitend in dit JSON formaat: 
      { "exercise": "string", "weight": number, "reps": number, "sets_count": number }
    `;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch (e) {
    return null;
  }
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
  } catch (err) {
    return [];
  }
}