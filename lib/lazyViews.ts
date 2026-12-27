/**
 * Schermen worden pas opgehaald als je ze opent. In een sportschool zonder
 * bereik kan dat niet meer, dus halen we ze na het opstarten alvast op: de
 * service worker bewaart ze, en daarna werkt elk scherm ook offline.
 *
 * `dynamic()` moet precies deze functies krijgen. Schrijf je er opnieuw
 * `() => import(...)` neer, dan maakt de bouwtool een tweede bestand en haalt
 * prefetchViews het verkeerde op.
 */
export const lazy = {
  ProfileHub: () => import('@/app/components/features/profile/ProfileHub'),
  PRDashboard: () => import('@/app/components/features/codex/PRDashboard'),
  TemplateManager: () => import('@/app/components/features/workout/TemplateManager'),
  Settings: () => import('@/app/components/features/settings/Settings'),
  VisitHistory: () => import('@/app/components/features/profile/VisitHistory'),
  TitanChat: () => import('@/app/components/features/chat/TitanChat'),
  ExerciseCodex: () => import('@/app/components/features/codex/ExerciseCodex'),
  MassVisualizer: () => import('@/app/components/features/workout/MassVisualizer'),
  WeeklyRecap: () => import('@/app/components/features/workout/WeeklyRecap'),
  PlateauCard: () => import('@/app/components/features/workout/PlateauCard'),
  GlobalLeaderboard: () => import('@/app/components/features/profile/GlobalLeaderboard'),
  RoadTo180: () => import('@/app/components/features/workout/RoadTo180'),
  ExerciseManager: () => import('@/app/components/features/profile/ExerciseManager'),
  BadgeGallery: () => import('@/app/components/features/profile/BadgeGallery'),
  Friends: () => import('@/app/components/features/profile/Friends'),
  ActivityFeed: () => import('@/app/components/features/profile/ActivityFeed'),
  ExportScreen: () => import('@/app/components/features/settings/ExportScreen'),
  FriendProfile: () => import('@/app/components/features/profile/FriendProfile'),
  BodyWeight: () => import('@/app/components/features/profile/BodyWeight'),
  MuscleMap: () => import('@/app/components/features/profile/MuscleMap'),
  Wrapped: () => import('@/app/components/features/wrapped/Wrapped'),
}

let started = false
export function prefetchViews(): void {
  if (started || !navigator.onLine) return
  started = true
  void (async () => {
    // één voor één, zodat het nooit in de weg zit; valt je internet weg, dan
    // gaat het verder zodra je weer online bent
    for (const load of [...Object.values(lazy), () => import('canvas-confetti')]) {
      try { await load() } catch { started = false; return }
    }
  })()
}
