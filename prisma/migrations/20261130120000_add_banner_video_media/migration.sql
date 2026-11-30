-- Add video support while preserving existing image banners.
CREATE TYPE "BannerMediaType" AS ENUM ('IMAGE', 'VIDEO');

ALTER TABLE "banners"
  ADD COLUMN "mediaType" "BannerMediaType" NOT NULL DEFAULT 'IMAGE',
  ADD COLUMN "videoUrl" TEXT,
  ADD COLUMN "videoPublicId" TEXT,
  ALTER COLUMN "imageUrl" DROP NOT NULL,
  ALTER COLUMN "imagePublicId" DROP NOT NULL;
