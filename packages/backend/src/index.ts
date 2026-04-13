import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { CreateEndpointSchema, UpdateEndpointSchema } from "@pingboard/shared";
import { db } from "./db";
import { endpoints, healthChecks } from "./db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { checkEndpoint } from "./engine/diagnostic";
import cron from "node-cron";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// --- API ROUTES ---

// 1. Create Endpoint
app.post("/api/endpoints", async (req, res) => {
  try {
    const data = CreateEndpointSchema.parse(req.body);
    const result = await db.insert(endpoints).values(data).returning();
    res.status(201).json(result[0]);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// 2. Get All Endpoints with Latest Status
app.get("/api/endpoints", async (req, res) => {
  try {
    // using raw sql for complex latest check & 24h uptime calculation simplified for now
    const allEndpoints = await db.select().from(endpoints);
    
    // Fetch latest check for each
    const endpointsWithChecks = await Promise.all(
      allEndpoints.map(async (ep) => {
        const latestCheck = await db.select()
          .from(healthChecks)
          .where(eq(healthChecks.endpoint_id, ep.id))
          .orderBy(desc(healthChecks.checked_at))
          .limit(1);

        // Fetch 24h checks to calculate uptime ratio
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const last24hChecks = await db.select()
          .from(healthChecks)
          .where(sql`${healthChecks.endpoint_id} = ${ep.id} AND ${healthChecks.checked_at} >= ${oneDayAgo}`);

        const upCount = last24hChecks.filter(c => c.status === 'up').length;
        const totalCount = last24hChecks.length;
        const uptime_24h = totalCount > 0 ? (upCount / totalCount) * 100 : null;

        return {
          ...ep,
          latest_check: latestCheck[0] || null,
          uptime_24h,
        };
      })
    );

    res.json(endpointsWithChecks);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Get Endpoint Details
app.get("/api/endpoints/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.select().from(endpoints).where(eq(endpoints.id, id)).limit(1);
    if (!result[0]) return res.status(404).json({ error: "Not found" });
    res.json(result[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Get Endpoints Checks history
app.get("/api/endpoints/:id/checks", async (req, res) => {
  try {
    const { id } = req.params;
    // last 100 checks for time series chart
    const result = await db.select().from(healthChecks)
      .where(eq(healthChecks.endpoint_id, id))
      .orderBy(desc(healthChecks.checked_at))
      .limit(100);
    
    // reverse to get chronological order for charts
    res.json(result.reverse());
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Trigger on-demand check
app.post("/api/endpoints/:id/check", async (req, res) => {
  try {
    const { id } = req.params;
    const endpoint = await db.select().from(endpoints).where(eq(endpoints.id, id)).limit(1);
    if (!endpoint[0]) return res.status(404).json({ error: "Not found" });

    const result = await checkEndpoint(endpoint[0].url);
    const dbCheck = await db.insert(healthChecks).values({
      endpoint_id: id,
      ...result,
    }).returning();

    res.json(dbCheck[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CRON JOB MANAGER ---
// Normally, we'd have a more robust scheduler. For simplicity, we run a cron every 1 minute.
// It checks which endpoints are due.
cron.schedule("* * * * *", async () => {
  console.log("[Scheduler] Running health checks...");
  try {
    const allEndpoints = await db.select().from(endpoints);
    
    const now = new Date();
    // A simplistic approach: just check all endpoints every minute for the prototype
    // In a real system we'd use `interval_minutes` to calculate if it's due
    for (const ep of allEndpoints) {
      // Just check everything every minute to quickly populate data
      checkEndpoint(ep.url).then(async (result) => {
        await db.insert(healthChecks).values({
          endpoint_id: ep.id,
          ...result,
        });
        console.log(`[Scheduler] Checked ${ep.url}: ${result.status} (${result.failure_category})`);
      }).catch(err => {
         console.error(`[Scheduler] Unknown error checking ${ep.url}:`, err);
      });
    }
  } catch (err) {
    console.error("[Scheduler] Error fetching endpoints", err);
  }
});


app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
