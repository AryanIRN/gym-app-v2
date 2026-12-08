-- Testdata zoals die er vóór de beveiligingsmigratie uitziet.
INSERT INTO auth.users (id, email, created_at) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'aryanimanipours@gmail.com', '2026-01-01'),
  ('00000000-0000-0000-0000-00000000000b', 'noaklaassen1404@gmail.com', '2026-01-02'),
  ('00000000-0000-0000-0000-00000000000c', 'jan@example.com',          '2026-01-03'),
  ('00000000-0000-0000-0000-00000000000d', 'piet@example.com',         '2026-01-04'),
  ('00000000-0000-0000-0000-00000000000e', 'jan@example.org',          '2026-01-05');  -- botst met Jan

INSERT INTO oefeningen (naam, categorie, username) VALUES
  ('Bench Press', 'Borst', NULL), ('Squat', 'Benen', NULL),
  ('Cable Fly', 'Borst', 'Aryan'), ('Hip Thrust', 'Benen', 'Noa');

INSERT INTO logs (username, oefening_naam, categorie, sets_data, datum) VALUES
  ('Aryan', 'Bench Press', 'Borst', '[{"gewicht":100,"reps":5}]', '2026-12-01'),
  ('Noa',   'Squat',       'Benen', '[{"gewicht":80,"reps":5}]',  '2026-12-01'),
  ('Jan',   'Squat',       'Benen', '[{"gewicht":90,"reps":5}]',  '2026-12-01'),
  ('Piet',  'Bench Press', 'Borst', '[{"gewicht":70,"reps":5}]',  '2026-12-01');

INSERT INTO user_bio (username, weekly_goal, current_weight, friend_code, is_private) VALUES
  ('Aryan', 4, 82, 'AAAAAA', false), ('Noa', 3, 60, 'NNNNNN', false),
  ('Jan', 3, 90, 'JJJJJJ', true),    ('Piet', 2, 75, 'PPPPPP', false);

INSERT INTO friends (username, friend_username, status) VALUES
  ('Aryan', 'Noa', 'accepted'),
  ('Jan', 'Aryan', 'accepted'),     -- vriend, maar Jan staat op privé
  ('Piet', 'Aryan', 'pending');     -- openstaand verzoek

INSERT INTO templates (naam, username) VALUES ('Push A', 'Aryan'), ('Legs', 'Noa');
INSERT INTO template_oefeningen (template_id, oefening_naam, volgorde)
  SELECT id, 'Bench Press', 0 FROM templates WHERE naam = 'Push A';
INSERT INTO template_oefeningen (template_id, oefening_naam, volgorde)
  SELECT id, 'Squat', 0 FROM templates WHERE naam = 'Legs';
INSERT INTO chat_messages (username, role, content) VALUES ('Aryan', 'user', 'geheim'), ('Noa', 'user', 'ook geheim');
INSERT INTO bodyweight_logs (username, datum, gewicht) VALUES ('Aryan', '2026-12-01', 82), ('Noa', '2026-12-01', 60);
INSERT INTO high_fives (from_user, to_user, event_key) VALUES ('Noa', 'Aryan', 'Aryan:2026-12-01');
