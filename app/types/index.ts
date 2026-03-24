export interface SetData {
  gewicht: string | number;
  reps: string | number;
  type?: string;
  status?: string;
  locked?: boolean;
  id?: string;
}

export interface LogEntry {
  id: any; // Allow string | number for legacy compat
  oefening_naam: string;
  categorie?: string;
  notitie?: string;
  sets_data: SetData[];
  datum?: string;
  username?: string;
  created_at?: string;
}
