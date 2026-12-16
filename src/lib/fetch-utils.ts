export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("请求超时（超过 15 秒无响应），请检查网络后重试。");
    }
    throw new Error("网络连接失败，请稍后重试。");
  } finally {
    clearTimeout(timer);
  }
}
