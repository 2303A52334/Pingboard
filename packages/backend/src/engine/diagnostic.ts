import type { FailureCategoryType } from "@pingboard/shared";

type DiagnosticResult = {
  status: "up" | "down";
  failure_category: FailureCategoryType;
  status_code: number | null;
  response_time_ms: number;
  diagnosis: string | null;
};

export async function checkEndpoint(url: string, timeoutMs: number = 10000): Promise<DiagnosticResult> {
  const start = performance.now();
  
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'PingBoard-Health-Monitor/1.0' },
      // we don't want to throw on non-2xx status, fetch natively doesn't anyway
    });

    clearTimeout(id);
    const end = performance.now();
    const duration = Math.round(end - start);

    if (response.ok) {
      return {
        status: "up",
        failure_category: "none",
        status_code: response.status,
        response_time_ms: duration,
        diagnosis: "Endpoint is operational and returning healthy status.",
      };
    } else {
      // It's not OK. Map the HTTP status
      if (response.status === 429) {
        return {
          status: "down",
          failure_category: "rate_limited",
          status_code: response.status,
          response_time_ms: duration,
          diagnosis: "The service is actively rate limiting requests (HTTP 429 Too Many Requests). Consider lowering the frequency of checks or ensuring you have the appropriate API quotas.",
        };
      } else if (response.status >= 500) {
        return {
          status: "down",
          failure_category: "http_5xx",
          status_code: response.status,
          response_time_ms: duration,
          diagnosis: `The service is experiencing internal errors (HTTP ${response.status}). The server is reachable but failing to process the request correctly.`,
        };
      } else {
        // Some other 4xx error (e.g. 401, 404), maybe it's considered operational but misconfigured?
        // Let's call it 'down' with 'none' or we can add a 'client_error' category. 
        // For now, let's map it to 'none' failure category but 'down' status.
        return {
          status: "down",
          failure_category: "none",
          status_code: response.status,
          response_time_ms: duration,
          diagnosis: `The service returned an unexpected client error (HTTP ${response.status}). Verify the endpoint URL and authentication.`,
        };
      }
    }
  } catch (error: any) {
    const end = performance.now();
    const duration = Math.round(end - start);

    // Map fetch errors
    if (error.name === 'AbortError') {
      return {
        status: "down",
        failure_category: "timeout",
        status_code: null,
        response_time_ms: duration,
        diagnosis: `The connection timed out after ${timeoutMs}ms. The server might be overloaded, dropping packets, or there is a routing issue preventing the TCP connection from completing.`,
      };
    }

    const cause = error.cause || error;
    const errCode = cause.code || '';

    if (errCode === 'ENOTFOUND' || errCode === 'EAI_AGAIN') {
      return {
        status: "down",
        failure_category: "dns_error",
        status_code: null,
        response_time_ms: duration,
        diagnosis: `DNS resolution failed. The domain name could not be resolved to an IP address. Check for expired domains, incorrect DNS records, or local resolver issues.`,
      };
    } else if (errCode === 'ECONNREFUSED') {
      return {
        status: "down",
        failure_category: "connection_refused",
        status_code: null,
        response_time_ms: duration,
        diagnosis: `Connection was actively refused by the target machine. This usually means no service is listening on the specified port, or a firewall is rejecting the connection on that port.`,
      };
    } else if (errCode.includes('CERT') || errCode.includes('TLS')) {
      return {
        status: "down",
        failure_category: "ssl_error",
        status_code: null,
        response_time_ms: duration,
        diagnosis: `SSL/TLS handshake failed (${errCode}). Verify that the SSL certificate is valid, not expired, and that the server supports required TLS protocols.`,
      };
    } else {
      // Generic connection error
      return {
        status: "down",
        failure_category: "none",
        status_code: null,
        response_time_ms: duration,
        diagnosis: `Network request failed with error: ${errCode || error.message}. Check network reachability and endpoint validity.`,
      };
    }
  }
}
