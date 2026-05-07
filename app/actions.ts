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

// 4. VOICE COMMAND PARSER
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

