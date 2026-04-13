import { z } from "zod";

export const FailureCategory = z.enum([
  "dns_error",
  "ssl_error",
  "timeout",
  "connection_refused",
  "http_5xx",
  "rate_limited",
  "none",
]);

export type FailureCategoryType = z.infer<typeof FailureCategory>;

export const EndpointStatus = z.enum(["up", "down"]);
export type EndpointStatusType = z.infer<typeof EndpointStatus>;

// Endpoint schemas
export const CreateEndpointSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  url: z.string().url("Must be a valid URL"),
  interval_minutes: z.number().int().min(1).max(60),
});

export type CreateEndpointPayload = z.infer<typeof CreateEndpointSchema>;

export const UpdateEndpointSchema = CreateEndpointSchema.partial();
export type UpdateEndpointPayload = z.infer<typeof UpdateEndpointSchema>;

export const EndpointResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  url: z.string(),
  interval_minutes: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  latest_check: z
    .object({
      status: EndpointStatus,
      failure_category: FailureCategory.nullable(),
      status_code: z.number().nullable(),
      response_time_ms: z.number(),
      diagnosis: z.string().nullable(),
      checked_at: z.string(),
    })
    .nullable(),
  uptime_24h: z.number().nullable(), // Optional calculation
});

export type EndpointResponse = z.infer<typeof EndpointResponseSchema>;

export const HealthCheckResponseSchema = z.object({
  id: z.string().uuid(),
  endpoint_id: z.string().uuid(),
  status: EndpointStatus,
  failure_category: FailureCategory.nullable(),
  status_code: z.number().nullable(),
  response_time_ms: z.number(),
  diagnosis: z.string().nullable(),
  checked_at: z.string(),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;
