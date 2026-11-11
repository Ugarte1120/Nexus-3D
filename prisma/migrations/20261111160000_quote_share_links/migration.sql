CREATE TABLE "quote_share_links" (
  "id" UUID NOT NULL,
  "quoteId" UUID NOT NULL,
  "tokenHash" CHAR(64) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quote_share_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_share_links_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "quote_share_links_tokenHash_key" ON "quote_share_links"("tokenHash");
CREATE INDEX "quote_share_links_quoteId_expiresAt_idx" ON "quote_share_links"("quoteId", "expiresAt");
ALTER TABLE "quote_share_links" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "quote_share_links" FROM PUBLIC, anon, authenticated;
