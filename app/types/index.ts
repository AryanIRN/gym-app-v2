export interface SetData {
  gewicht: string | number;
  reps: string | number;
  type?: string;
  status?: string;
  locked?: boolean;
  id?: string;
  // Set comes from a template suggestion (previous session values).
  // Stripped on save; excluded from today's stats until the user confirms.
  pending?: boolean;
}

export interface LogEntry {
  id: string | number; // Allow string | number for legacy compat
  oefening_naam: string;
  categorie?: string;
  notitie?: string;
  sets_data: SetData[];
  datum?: string;
  username?: string;
  created_at?: string;
}
