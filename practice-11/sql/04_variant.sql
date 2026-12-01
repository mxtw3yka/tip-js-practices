-- Индивидуальный вариант № 4: число задач каждого приоритета.
-- Порядок high, medium, low задаётся явно, не алфавитно.
-- На исходном наборе: high 5; medium 4; low 3.

SELECT
  t.priority,
  count(*) AS tasks_total
FROM public.tasks t
GROUP BY t.priority
ORDER BY CASE t.priority
  WHEN 'high' THEN 1
  WHEN 'medium' THEN 2
  WHEN 'low' THEN 3
END;
