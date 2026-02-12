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
  if (model === "gemini-3-flash-preview") {
    return (input * 0.50 / 1_000_000) + (output * 3.00 / 1_000_000);
  }
  // Gemini 2.0 Flash: $0.10 per 1M input / $0.40 per 1M output
  if (model === "gemini-2.0-flash") {
    return (input * 0.10 / 1_000_000) + (output * 0.40 / 1_000_000);
  }
  // Gemini 2.0 Flash-Lite: $0.075 per 1M input / $0.30 per 1M output
  if (model === "gemini-2.0-flash-lite") {
    return (input * 0.075 / 1_000_000) + (output * 0.30 / 1_000_000);
  }
  return 0;
}

export async function getGymAdvice(prompt: string) {
  try {
    if (!apiKey) throw new Error("GEMINI_API_KEY ontbreekt");
    const modelName = "gemini-2.0-flash";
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
    const modelName = "gemini-2.0-flash-lite"; // Switched to Lite for speed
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
    const modelName = "gemini-3-flash-preview";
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