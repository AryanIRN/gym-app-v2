/**
 * TITAN RECOVERY ENGINE
 * Berekent de status van een spiergroep op basis van rusttijd.
 */
export const getMuscleStatus = (lastTrainedDate: string | null): 'red' | 'orange' | 'blue' => {
  if (!lastTrainedDate) return 'blue'; // Nooit getraind = klaar voor actie

  const now = new Date();
  const last = new Date(lastTrainedDate);
  
  // Bereken verschil in uren
  const diffInMs = now.getTime() - last.getTime();
  const diffInHours = diffInMs / (1000 * 60 * 60);

  // 0-24u: Overload (Rood) - Spier is nog in acute herstelfase
  if (diffInHours < 24) return 'red';
  
  // 24-48u: Fatigued (Oranje) - Spier is aan het herstellen, maar nog niet 100%
  if (diffInHours < 48) return 'orange';
  
  // 48u+: Ready (Blauw) - Optimale tijd voor een nieuwe prikkel
  return 'blue';
};