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

// Проверяем адрес до создания клиента и до составления отдельного запроса.
function normalizeBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string") {
    throw new TypeError("baseUrl должен быть абсолютным HTTP-адресом.");
  }
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным HTTP-адресом.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.href.includes("?")
      || url.href.includes("#")) {
    throw new TypeError("baseUrl должен быть HTTP-адресом без query и hash.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString().replace(/\/$/, "");
}

// URLSearchParams кодирует строковые значения; false и 0 сохраняются.
export function buildUrl(baseUrl, path, query = {}) {
  if (typeof path !== "string" || !path.trim() || /^https?:\/\//i.test(path)
      || path.includes("?") || path.includes("#")) {
    throw new TypeError("path должен быть непустым относительным путём.");
  }
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new TypeError("query должен быть объектом.");
  }
  const url = new URL(normalizeBaseUrl(baseUrl));
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.append(key, String(value));
    }
  }
  return url.toString();
}

function isJson(response) {
  return /^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "");
}

// fetchFn подменяется в модульных проверках, не меняя код транспорта.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 2000,
} = {}) {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  if (typeof fetchFn !== "function" || !Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("Требуются fetchFn и положительный целый timeoutMs.");
  }

  return {
    async requestJson(path, { query, signal, timeoutMs: requestTimeoutMs = timeoutMs } = {}) {
      if (!Number.isSafeInteger(requestTimeoutMs) || requestTimeoutMs <= 0) {
        throw new TypeError("timeoutMs должен быть положительным целым числом.");
      }
      if (signal !== undefined && !(signal instanceof AbortSignal)) {
        throw new TypeError("signal должен быть AbortSignal.");
      }
      const url = buildUrl(normalizedBaseUrl, path, query);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort(new DOMException("Время ожидания истекло.", "TimeoutError"));
      }, requestTimeoutMs);
      const onAbort = () => {
        clearTimeout(timer);
        controller.abort(signal.reason);
      };
      if (signal?.aborted) onAbort();
      else signal?.addEventListener("abort", onAbort, { once: true });

      try {
        let response;
        try {
          response = await fetchFn(url, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
        } catch (cause) {
          if (timedOut) {
            throw new ApiError("Время ожидания запроса истекло.", {
              kind: "timeout", url, cause,
            });
          }
          if (signal?.aborted) {
            throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
          }
          throw new ApiError("Сетевая ошибка запроса.", { kind: "network", url, cause });
        }
        if (!(response instanceof Response)) {
          throw new ApiError("Сервер вернул не объект Response.", {
            kind: "invalid-response", url,
          });
        }
        if (!response.ok) {
          let errorPayload;
          if (isJson(response)) {
            try {
              errorPayload = (await response.json())?.error;
            } catch {
              // Некорректное тело не скрывает HTTP-статус.
            }
          }
          const error = errorPayload && typeof errorPayload === "object" ? errorPayload : {};
          throw new ApiError(
            typeof error.message === "string" ? error.message : `HTTP ${response.status}`,
            {
              kind: "http",
              status: response.status,
              code: typeof error.code === "string" ? error.code : null,
              details: error.details ?? null,
              url,
            },
          );
        }
        if (response.status === 204) return null;
        if (!isJson(response)) {
          throw new ApiError("Ответ сервера не содержит JSON.", {
            kind: "invalid-response", url,
          });
        }
        try {
          return await response.json();
        } catch (cause) {
          if (timedOut || signal?.aborted) {
            throw new ApiError(timedOut ? "Время ожидания запроса истекло." : "Запрос отменён.", {
              kind: timedOut ? "timeout" : "aborted", url, cause,
            });
          }
          throw new ApiError("Не удалось разобрать JSON ответа.", {
            kind: "invalid-response", url, cause,
          });
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    },
  };
}
