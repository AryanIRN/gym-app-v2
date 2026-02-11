'use server'

import { GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from "@/lib/supabase";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

// --- AI CORE ACTIONS ---

/**
 * TREND COACH: Voor het snelle advies op het dashboard.
 */
export async function getGymAdvice(prompt: string) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error: any) {
    console.error("TITAN ADVICE ERROR:", error.message);
    
    // Fallback naar pro als preview even niet reageert
    try {
      const fallback = genAI.getGenerativeModel({ model: "gemini-pro" });
      const res = await fallback.generateContent(prompt);
      return res.response.text();
    } catch (e) {
      return "Titan Intelligence offline. Check terminal voor 404/403 errors.";
    }
  }
}

/**
 * COMMAND CENTER CHAT: Voor de diepe gesprekken over je data.
 */
export async function chatWithTitan(userMessage: string, historySummary: string) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });
    
    const prompt = `
      Jij bent de TITAN Elite Coach. Een high-performance trainer die spreekt in feiten en motivatie.
      
      TRAININGSHISTORIE:
      ${historySummary}
      
      VRAAG: "${userMessage}"
      
      STIJLREGELS:
      1. Wees beknopt (maximaal 5-6 zinnen).
      2. Erken prestaties direct (bijv. die 155kg bench is bruut).
      3. Geef 1 of 2 harde technische tips gebaseerd op progressive overload.
      4. Gebruik een krachtige, sport-tech toon (geen overbodige intro's/outro's).
      5. Formatteer belangrijke stats in **bold**.
    `;

    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error: any) {
    console.error("TITAN COMMAND ERROR:", error.message);
    return `Strategisch systeem herstelt. Error: ${error.message}`;
  }
}

// --- DATABASE CRUD ACTIONS ---

/**
 * Verwijder een log sessie
 */
export async function deleteLog(id: string) {
  const { error } = await supabase
    .from('logs')
    .delete()
    .eq('id', id);
  
  if (error) throw new Error(error.message);
  return { success: true };
}

/**
 * Update een bestaande log sessie
 */
export async function updateLog(id: string, updates: { oefening_naam: string, sets_data: any[] }) {
  const { error } = await supabase
    .from('logs')
    .update({ 
      oefening_naam: updates.oefening_naam, 
      sets_data: updates.sets_data 
    })
    .eq('id', id);
  
  if (error) throw new Error(error.message);
  return { success: true };
}