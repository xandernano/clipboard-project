// Generated from contracts/openapi.json Health schema. Do not edit by hand.
export interface Health {
  status: "ok" | "degraded";
  database: "ready" | "unavailable";
  gemini_configured: boolean;
}
