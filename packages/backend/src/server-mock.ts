import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { CreateEndpointSchema } from "@pingboard/shared";
import { checkEndpoint } from "./engine/diagnostic";
import cron from "node-cron";
import crypto from "crypto";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// --- IN-MEMORY MOCK DATABASE ---
let endpoints: any[] = [];
let healthChecks: any[] = [];

// Populate some initial fake data
const initialEndpoints = [
  { id: crypto.randomUUID(), name: "Example API", url: "https://example.com/api", interval_minutes: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: crypto.randomUUID(), name: "Bad SSL Site", url: "https://expired.badssl.com/", interval_minutes: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: crypto.randomUUID(), name: "Server Error API", url: "https://httpstat.us/500", interval_minutes: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
];
endpoints.push(...initialEndpoints);

// Helper to simulate realistic checks
async function simulateCheck(url: string) {
  const baseMs = Math.round(100 + Math.random() * 50);
  if (url.includes("example.com")) {
    return { status: "up", failure_category: "none", status_code: 200, response_time_ms: baseMs, diagnosis: "Endpoint is operational and returning healthy status." };
  } else if (url.includes("badssl.com")) {
    return { status: "down", failure_category: "ssl_error", status_code: null, response_time_ms: baseMs + 50, diagnosis: "SSL/TLS handshake failed (CERT_HAS_EXPIRED). Verify that the SSL certificate is valid and not expired." };
  } else if (url.includes("500") || url.includes("httpstat")) {
    return { status: "down", failure_category: "http_5xx", status_code: 500, response_time_ms: baseMs + 100, diagnosis: "The service is experiencing internal errors (HTTP 500). The server is reachable but failing to process the request correctly." };
  }
  return { status: "up", failure_category: "none", status_code: 200, response_time_ms: baseMs, diagnosis: "Operational" };
}

// --- API ROUTES ---

// 1. Create Endpoint
app.post("/api/endpoints", async (req, res) => {
  try {
    const data = CreateEndpointSchema.parse(req.body);
    const newEp = {
      id: crypto.randomUUID(),
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    endpoints.push(newEp);
    res.status(201).json(newEp);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// 2. Get All Endpoints with Latest Status
app.get("/api/endpoints", async (req, res) => {
  try {
    const endpointsWithChecks = endpoints.map((ep) => {
      const epChecks = healthChecks.filter(c => c.endpoint_id === ep.id).sort((a, b) => new Date(b.checked_at).getTime() - new Date(a.checked_at).getTime());
      const latestCheck = epChecks[0] || null;

      const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
      const last24hChecks = epChecks.filter(c => new Date(c.checked_at).getTime() >= oneDayAgo);
      
      const upCount = last24hChecks.filter(c => c.status === 'up').length;
      const totalCount = last24hChecks.length;
      const uptime_24h = totalCount > 0 ? (upCount / totalCount) * 100 : null;

      return {
        ...ep,
        latest_check: latestCheck,
        uptime_24h,
      };
    });

    res.json(endpointsWithChecks);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Get Endpoint Details
app.get("/api/endpoints/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const result = endpoints.find(e => e.id === id);
    if (!result) return res.status(404).json({ error: "Not found" });
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Get Endpoints Checks history
app.get("/api/endpoints/:id/checks", async (req, res) => {
  try {
    const { id } = req.params;
    const epChecks = healthChecks
      .filter(c => c.endpoint_id === id)
      .sort((a, b) => new Date(b.checked_at).getTime() - new Date(a.checked_at).getTime())
      .slice(0, 100);
    
    res.json(epChecks.reverse());
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Trigger on-demand check
app.post("/api/endpoints/:id/check", async (req, res) => {
  try {
    const { id } = req.params;
    const endpoint = endpoints.find(e => e.id === id);
    if (!endpoint) return res.status(404).json({ error: "Not found" });

    const result = await simulateCheck(endpoint.url);
    const dbCheck = {
      id: crypto.randomUUID(),
      endpoint_id: id,
      ...result,
      checked_at: new Date().toISOString()
    };
    healthChecks.push(dbCheck);

    res.json(dbCheck);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CRON JOB MANAGER ---
cron.schedule("*/10 * * * * *", async () => {
  // every 10 seconds for demo purposes
  try {
    for (const ep of endpoints) {
      simulateCheck(ep.url).then((result) => {
        healthChecks.push({
          id: crypto.randomUUID(),
          endpoint_id: ep.id,
          ...result,
          checked_at: new Date().toISOString()
        });
      }).catch(err => {
         console.error(`[Scheduler] Error`, err);
      });
    }
  } catch (err) { }
});


app.listen(PORT, () => {
  console.log(`Mock Server is running on port ${PORT}`);
});
