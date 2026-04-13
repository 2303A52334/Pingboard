import type { CreateEndpointPayload, EndpointResponse, HealthCheckResponse } from "@pingboard/shared";

const API_BASE = "http://localhost:3001/api";

export async function getEndpoints(): Promise<EndpointResponse[]> {
  const res = await fetch(`${API_BASE}/endpoints`);
  if (!res.ok) throw new Error("Failed to fetch endpoints");
  return res.json();
}

export async function getEndpoint(id: string): Promise<EndpointResponse> {
  const res = await fetch(`${API_BASE}/endpoints/${id}`);
  if (!res.ok) throw new Error("Failed to fetch endpoint");
  return res.json();
}

export async function createEndpoint(data: CreateEndpointPayload): Promise<EndpointResponse> {
  const res = await fetch(`${API_BASE}/endpoints`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create endpoint");
  return res.json();
}

export async function getEndpointChecks(id: string): Promise<HealthCheckResponse[]> {
  const res = await fetch(`${API_BASE}/endpoints/${id}/checks`);
  if (!res.ok) throw new Error("Failed to fetch checks");
  return res.json();
}

export async function triggerCheck(id: string): Promise<HealthCheckResponse> {
  const res = await fetch(`${API_BASE}/endpoints/${id}/check`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to trigger check");
  return res.json();
}
