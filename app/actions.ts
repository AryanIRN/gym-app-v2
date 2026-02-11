'use server'

import { GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from "@/lib/supabase";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey || "");

export async function getGymAdvice(prompt: string) {
  try {
    if (!apiKey) throw new Error("GEMINI_API_KEY ontbreekt");

    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash", 
      generationConfig: { maxOutputTokens: 500, temperature: 0.7 } 
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    
    return {
      text: response.text(),
      usage: response.usageMetadata
    };
  } catch (error: any) {
    console.error("TITAN ADVICE ERROR:", error.message);
    return { text: `Systeemfout: ${error.message}`, usage: null };
  }
}

export async function getTitanDeepAnalysis(prompt: string) {
  try {
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash", 
      generationConfig: { maxOutputTokens: 1000, temperature: 0.8 } 
    });
    const result = await model.generateContent(prompt);
    const response = await result.response;

    return {
      text: response.text(),
      usage: response.usageMetadata
    };
  } catch (error: any) {
    console.error("TITAN DEEP ERROR:", error.message);
    return { text: "Analyse systeem offline. Check terminal.", usage: null };
  }
}

export async function chatWithTitan(userMessage: string, historySummary: string) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    const prompt = `Jij bent TITAN AI. Context: ${historySummary}. Vraag: ${userMessage}.`;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;

    return {
      text: response.text(),
      usage: response.usageMetadata
    };
  } catch (error: any) {
    console.error("TITAN CHAT ERROR:", error.message);
    return { text: "Chat offline. Check terminal.", usage: null };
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

// Voeg deze toe aan je bestaande 'use server' acties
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