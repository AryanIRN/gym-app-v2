-- Alleen als je het herstel van je War Room-logs ongedaan wilt maken.
update public.logs l
   set sets_data = b.sets_data
  from backup.war_room_logs_20261226 b
 where l.id = b.id;
