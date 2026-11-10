-- Nullable keys preserve historical records; all new application writes supply one.
ALTER TABLE public.payments ADD COLUMN "requestId" UUID;
CREATE UNIQUE INDEX "payments_requestId_key" ON public.payments("requestId");
ALTER TABLE public.production_jobs ADD COLUMN "requestId" UUID;
CREATE UNIQUE INDEX "production_jobs_requestId_key" ON public.production_jobs("requestId");

-- Fail rather than silently delete or merge any pre-existing duplicate consumption.
CREATE UNIQUE INDEX "inventory_movements_job_material_consumption_key"
ON public.inventory_movements("productionJobId", "materialId")
WHERE "productionJobId" IS NOT NULL AND type = 'CONSUMPTION';

CREATE TABLE public.request_rate_limits (
  key VARCHAR(100) PRIMARY KEY,
  count INTEGER NOT NULL CHECK (count > 0),
  "resetAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "request_rate_limits_resetAt_idx" ON public.request_rate_limits("resetAt");
ALTER TABLE public.request_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.request_rate_limits FROM PUBLIC, anon, authenticated;
