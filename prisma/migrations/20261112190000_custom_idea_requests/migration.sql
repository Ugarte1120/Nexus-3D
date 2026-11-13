BEGIN;

ALTER TABLE public.quote_requests ADD COLUMN "ideaQuantity" INTEGER
  CHECK ("ideaQuantity" BETWEEN 1 AND 1000000);

CREATE TABLE public.quote_request_references (
  id UUID PRIMARY KEY,
  "requestId" UUID NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "storagePath" VARCHAR(500) NOT NULL UNIQUE,
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 2),
  UNIQUE ("requestId", position)
);
ALTER TABLE public.quote_request_references ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.quote_request_references FROM PUBLIC, anon, authenticated;

-- Customer references are private; only the server can upload or sign read URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('quote-references', 'quote-references', false, 2097152, ARRAY['image/webp']);

COMMIT;
