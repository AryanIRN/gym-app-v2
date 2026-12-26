-- Zoals ze in de echte database stonden: open voor iedereen.
CREATE TABLE system_secrets (key text, hash text);
CREATE TABLE fuel (id int, username text);
CREATE TABLE meal_templates (id int, username text);
CREATE TABLE weight_logs (id int, username text);
CREATE TABLE messages (id int, username text);
GRANT ALL ON system_secrets, fuel, meal_templates, weight_logs, messages TO anon, authenticated;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Iedereen kan berichten plaatsen" ON messages FOR INSERT WITH CHECK (true);
CREATE POLICY "Iedereen kan berichten lezen" ON messages FOR SELECT USING (true);
CREATE FUNCTION check_chat_access(input_password text) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS 'SELECT true';
INSERT INTO fuel VALUES (1, 'Aryan');
