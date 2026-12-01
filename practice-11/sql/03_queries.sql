-- Обязательные запросы Q1–Q7 (раздел 7 методички). Запросы не изменяют данные.
-- Каждый запрос завершается ; и содержит явный ORDER BY.

-- Q1: все задачи с названием категории через JOIN; порядок по id задачи.
-- Ожидается 12 строк, колонка category_name.
SELECT
  t.id,
  t.title,
  t.completed,
  t.priority,
  c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

-- Q2: невыполненные задачи высокого приоритета в категории 2.
-- Ожидается id 4 и 34.
SELECT
  t.id,
  t.title,
  t.completed,
  t.priority,
  t.category_id
FROM public.tasks t
WHERE NOT t.completed AND t.priority = 'high' AND t.category_id = 2
ORDER BY t.id;

-- Q3: поиск «ПРОВЕР» в названии без учёта регистра.
-- Ожидается id 7 и 16.
SELECT
  t.id,
  t.title
FROM public.tasks t
WHERE t.title ILIKE '%ПРОВЕР%'
ORDER BY t.id;

-- Q4: число задач в каждой категории, включая категории без задач (LEFT JOIN).
-- Ожидается 1 → 3; 2 → 6; 3 → 3.
SELECT
  c.id,
  c.name,
  count(t.id) AS tasks_total
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5: число выполненных и невыполненных задач в каждой категории.
-- Ожидается 1 → 1/2; 2 → 2/4; 3 → 2/1.
SELECT
  c.id,
  c.name,
  count(t.id) FILTER (WHERE t.completed) AS completed_total,
  count(t.id) FILTER (WHERE NOT t.completed) AS active_total
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6: категории, имеющие не менее четырёх задач (HAVING).
-- Ожидается категория 2, количество 6.
SELECT
  c.id,
  c.name,
  count(t.id) AS tasks_total
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

-- Q7: задача id 4 с именами полей API; category_id как "categoryId".
-- Ожидается одна строка, categoryId 2.
SELECT
  t.id,
  t.title,
  t.completed,
  t.priority,
  t.category_id AS "categoryId"
FROM public.tasks t
WHERE t.id = 4
ORDER BY t.id;

-- КР4: все невыполненные задачи высокого приоритета, без ограничения категории.
-- shortcut: id отражает порядок вставки только при сгенерированных id, добавить created_at при требовании точной хронологии.
SELECT
  t.id,
  t.title,
  t.completed,
  t.priority
FROM public.tasks t
WHERE NOT t.completed AND t.priority = 'high'
ORDER BY t.id;
