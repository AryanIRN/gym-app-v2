export const THEME = {
  // Kleuren & Containers
  bg: "bg-[#09090b]",
  surface: "bg-zinc-900/40 backdrop-blur-md border border-white/5 shadow-xl",
  surfaceAccent: "bg-zinc-900 border-blue-500/30 shadow-[0_0_20px_rgba(59,130,246,0.1)]",
  
  // Layout elementen
  card: "p-5 rounded-xl border transition-all duration-300",
  input: "w-full bg-zinc-900/60 border border-white/10 p-4 rounded-xl font-mono text-sm outline-none focus:border-blue-500/50 transition-all text-zinc-100 placeholder:text-zinc-700",
  
  // Typografie
  textMain: "text-zinc-100",
  textMuted: "text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px]",
  textAccent: "text-blue-500 font-black italic uppercase tracking-tighter",
  heading: "text-lg font-bold tracking-tight uppercase italic text-zinc-100",
  
  // Interactie
  btnPrimary: "bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase text-[10px] px-6 py-3 rounded-lg transition-all active:scale-95 shadow-lg shadow-blue-500/10",
  btnSecondary: "bg-zinc-800/50 hover:bg-zinc-800 text-zinc-300 font-bold uppercase text-[10px] px-4 py-2 rounded-lg transition-all",
  btnGhost: "p-2 text-zinc-600 hover:text-zinc-100 transition-colors",
  
  // Specifiek voor PR's (De ontbrekende onderdelen)
  prSurface: "bg-gradient-to-br from-zinc-900 to-black border-amber-500/50 shadow-[0_0_40px_rgba(245,158,11,0.15)]",
  prGlow: "absolute -right-10 -top-10 w-32 h-32 bg-amber-500/20 blur-[50px] pointer-events-none",
  prCard: "border-amber-500/30 bg-amber-500/[0.02] shadow-[0_0_15px_rgba(245,158,11,0.05)]",
  prText: "text-amber-500"
}