// Vanta dist-bundels hebben geen eigen types — minimale declaratie zodat de
// dynamische imports in HeavyFX type-checken.
type VantaEffect = { destroy: () => void }
type VantaFactory = (opts: Record<string, unknown>) => VantaEffect

declare module 'vanta/dist/vanta.waves.min' { const f: VantaFactory; export default f }
declare module 'vanta/dist/vanta.halo.min' { const f: VantaFactory; export default f }
declare module 'vanta/dist/vanta.net.min' { const f: VantaFactory; export default f }
declare module 'vanta/dist/vanta.fog.min' { const f: VantaFactory; export default f }
