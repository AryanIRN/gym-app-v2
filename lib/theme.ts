export const THEME = {
  // Kleuren & Containers
  bg: "bg-[#09090b]",
  surface: "bg-neutral-900/50 border border-white/[0.06]",
  surfaceAccent: "bg-neutral-900 border-primary/20",

  // Layout elementen
  card: "p-5 rounded-2xl border transition-all duration-200",
  input: "w-full bg-neutral-900/60 border border-white/10 p-4 rounded-xl text-sm outline-none focus:border-primary/40 transition-all text-neutral-100 placeholder:text-neutral-600",

  // Typografie
  textMain: "text-neutral-100",
  textMuted: "text-neutral-500 text-xs",
  textAccent: "text-accent font-semibold",
  heading: "text-lg font-bold tracking-tight text-neutral-100",

  // Interactie
  btnPrimary: "bg-primary hover:bg-accent text-white font-semibold text-sm px-6 py-3 rounded-xl transition-all active:scale-95",
  btnSecondary: "bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-medium text-sm px-4 py-2 rounded-xl transition-all",
  btnGhost: "p-2 text-neutral-500 hover:text-neutral-100 transition-colors",

  // PR stays special — amber/gold with glow
  prSurface: "bg-gradient-to-br from-neutral-900 to-black border-amber-500/50 shadow-[0_0_40px_rgba(245,158,11,0.15)]",
  prGlow: "absolute -right-10 -top-10 w-32 h-32 bg-amber-500/20 blur-[50px] pointer-events-none",
  prCard: "border-amber-500/30 bg-amber-500/[0.02] shadow-[0_0_15px_rgba(245,158,11,0.05)]",
  prText: "text-amber-500"
}