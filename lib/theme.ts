export const THEME = {
  // Kleuren & Containers
  bg: "bg-[#09090b]",
  surface: "bg-neutral-900/40 backdrop-blur-md border border-white/5 shadow-xl",
  
  // HIER: bg-primary/30 werkt nu automatisch dankzij Tailwind v4
  surfaceAccent: "bg-neutral-900 border-primary/30 shadow-[0_0_20px_rgba(var(--primary),0.1)]",
  
  // Layout elementen
  card: "p-5 rounded-xl border transition-all duration-300",
  input: "w-full bg-neutral-900/60 border border-white/10 p-4 rounded-xl font-mono text-sm outline-none focus:border-primary/50 transition-all text-neutral-100 placeholder:text-neutral-700",
  
  // Typografie
  textMain: "text-neutral-100",
  textMuted: "text-neutral-500 font-bold uppercase tracking-[0.2em] text-[10px]",
  textAccent: "text-accent font-black italic uppercase tracking-tighter",
  heading: "text-lg font-bold tracking-tight uppercase italic text-neutral-100",
  
  // Interactie
  btnPrimary: "bg-primary hover:bg-accent text-white font-bold uppercase text-[10px] px-6 py-3 rounded-lg transition-all active:scale-95 shadow-lg shadow-primary/20",
  btnSecondary: "bg-neutral-800/50 hover:bg-neutral-800 text-neutral-300 font-bold uppercase text-[10px] px-4 py-2 rounded-lg transition-all",
  btnGhost: "p-2 text-neutral-600 hover:text-neutral-100 transition-colors",
  
  // Specifiek voor PR's (Blijft Goud/Amber)
  prSurface: "bg-gradient-to-br from-neutral-900 to-black border-amber-500/50 shadow-[0_0_40px_rgba(245,158,11,0.15)]",
  prGlow: "absolute -right-10 -top-10 w-32 h-32 bg-amber-500/20 blur-[50px] pointer-events-none",
  prCard: "border-amber-500/30 bg-amber-500/[0.02] shadow-[0_0_15px_rgba(245,158,11,0.05)]",
  prText: "text-amber-500"
}