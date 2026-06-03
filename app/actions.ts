'use server'

import { supabase } from "@/lib/supabase";

/**
 * Server-side DB utilities.
 *
 * Note: the Titan AI lives entirely in the streaming route at
 * app/api/chat/route.ts. The Gemini helper actions that used to sit here
 * (getGymAdvice / getTitanDeepAnalysis / chatWithTitan / processVoiceCommand)
 * were never wired to any caller and duplicated that route's system prompt, so
 * they were removed. Restore from git history if you build voice input later.
 */

/** Delete a workout log by id. Returns { success }. */
export async function deleteLog(id: string) {
  const { error } = await supabase.from('logs').delete().eq('id', id);
  if (error) { console.error('DELETE LOG ERROR:', error.message); return { success: false } }
  return { success: true };
}
