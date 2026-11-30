-- No legacy IFRAME rows existed when this migration was prepared.
-- Convert any unexpected legacy value to VIDEO while rebuilding the enum.
ALTER TABLE "product_images"
  ALTER COLUMN "mediaType" DROP DEFAULT;

ALTER TYPE "ProductMediaType" RENAME TO "ProductMediaType_old";

CREATE TYPE "ProductMediaType" AS ENUM ('IMAGE', 'VIDEO');

ALTER TABLE "product_images"
  ALTER COLUMN "mediaType" TYPE "ProductMediaType"
  USING (
    CASE
      WHEN "mediaType"::text = 'IMAGE' THEN 'IMAGE'
      ELSE 'VIDEO'
    END
  )::"ProductMediaType";

DROP TYPE "ProductMediaType_old";

ALTER TABLE "product_images"
  ALTER COLUMN "mediaType" SET DEFAULT 'IMAGE'::"ProductMediaType";
