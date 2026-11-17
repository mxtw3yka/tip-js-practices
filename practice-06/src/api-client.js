export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

// Путь API добавляется к baseUrl, а пустые параметры не передаются серверу.
export function buildUrl(baseUrl, path, query = {}) {
  const url = new URL(`${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`);
  for (const [name, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(name, String(value));
    }
  }
  return url.href;
}

export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным адресом HTTP API.");
  }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.search || parsed.hash
      || typeof fetchFn !== "function" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("Неверная конфигурация HTTP-клиента.");
  }

  async function requestJson(path, {
    method = "GET",
    query = {},
    body,
    signal,
    timeoutMs: requestTimeout = timeoutMs,
  } = {}) {
    const verb = typeof method === "string" ? method.toUpperCase() : "";
    if (!["GET", "POST", "PATCH", "DELETE"].includes(verb)) {
      throw new TypeError("Неподдерживаемый метод HTTP.");
    }
    if (verb === "GET" && body !== undefined) {
      throw new TypeError("GET не принимает тело запроса.");
    }
    if (!Number.isFinite(requestTimeout) || requestTimeout <= 0) {
      throw new TypeError("Тайм-аут должен быть положительным числом.");
    }
    const url = buildUrl(parsed.href, path, query);
    const controller = new AbortController();
    const abortFromOutside = () => controller.abort(signal.reason);
    if (signal?.aborted) abortFromOutside();
    else signal?.addEventListener("abort", abortFromOutside, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, requestTimeout);
    const headers = { Accept: "application/json" };
    const options = { method: verb, headers, signal: controller.signal };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetchFn(url, options);
      if (controller.signal.aborted) throw controller.signal.reason;
      if (!response.ok) {
        let payload;
        try {
          if (response.headers.get("content-type")?.toLowerCase().includes("application/json")) {
            payload = await response.json();
          }
        } catch {
          // Некорректное тело ошибки не скрывает её HTTP-статус.
        }
        if (controller.signal.aborted) throw controller.signal.reason;
        const error = payload?.error;
        throw new ApiError(
          typeof error?.message === "string" ? error.message : `Сервер вернул ошибку ${response.status}.`,
          {
            kind: "http", status: response.status, url,
            code: typeof error?.code === "string" ? error.code : null,
            details: error?.details ?? null,
          },
        );
      }
      if (response.status === 204) return null;
      if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) {
        throw new ApiError("Сервер вернул не JSON.", { kind: "invalid-response", url });
      }
      try {
        const result = await response.json();
        if (controller.signal.aborted) throw controller.signal.reason;
        return result;
      } catch (cause) {
        if (controller.signal.aborted) throw cause;
        throw new ApiError("Не удалось прочитать JSON ответа.", { kind: "invalid-response", url, cause });
      }
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
      if (timedOut) throw new ApiError("Истекло время ожидания ответа.", { kind: "timeout", url, cause });
      if (signal?.aborted || controller.signal.aborted) {
        throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
      }
      throw new ApiError("Нет соединения с сервером.", { kind: "network", url, cause });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abortFromOutside);
    }
  }

  return { requestJson };
}
