/** Calls to the stateless serverless API that ships with the web build (api/index.js). */
import { WEB_API_BASE } from "./mode";

export class ServerError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function callServer<T = any>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${WEB_API_BASE}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ServerError("Network error", 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ServerError(data?.message || `Request failed (${response.status})`, response.status, data?.code);
  }
  if (data?.status === "error") {
    throw new ServerError(data.message || "Request failed", response.status, data.code);
  }
  return data as T;
}
