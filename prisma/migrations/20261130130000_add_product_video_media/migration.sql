-- Preserve existing product image rows while allowing mixed image and video galleries.
CREATE TYPE "ProductMediaType" AS ENUM ('IMAGE', 'VIDEO');

ALTER TABLE "product_images"
  ADD COLUMN "mediaType" "ProductMediaType" NOT NULL DEFAULT 'IMAGE',
  ADD COLUMN "videoUrl" TEXT,
  ADD COLUMN "videoPublicId" TEXT,
  ALTER COLUMN "imageUrl" DROP NOT NULL,
  ALTER COLUMN "publicId" DROP NOT NULL;

CREATE UNIQUE INDEX "product_images_videoPublicId_key"
  ON "product_images"("videoPublicId");
