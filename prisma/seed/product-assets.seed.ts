import { readdir } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import {
  Prisma,
  ProductStatus,
} from '../../src/infrastructure/database/generated/prisma/client.js';
import { v2 as cloudinary } from 'cloudinary';
import { prisma } from './client.js';

type AssetCategory = {
  folder: string;
  categoryName: string;
  titlePrefix: string;
  description: string;
};

const assetCategories: AssetCategory[] = [
  {
    folder: 't-shirts',
    categoryName: 'T-Shirts',
    titlePrefix: 'Imported T-Shirt Asset',
    description:
      'A casual T-shirt selected for everyday comfort and versatile styling. Confirm fabric composition, fit and care instructions before publishing.',
  },
  {
    folder: 'shoes',
    categoryName: 'Shoes',
    titlePrefix: 'Imported Footwear Asset',
    description:
      'A footwear catalog item suitable for everyday styling. Confirm the exact shoe type, material, sizing and care details before publishing.',
  },
  {
    folder: 'watches-clocks',
    categoryName: 'Watches',
    titlePrefix: 'Imported Watch Asset',
    description:
      'A timepiece catalog item selected for the watches collection. Confirm whether this is a wristwatch or clock, along with movement, material and dimensions before publishing.',
  },
  {
    folder: 'pants-jeans',
    categoryName: 'Pants & Trousers',
    titlePrefix: 'Imported Bottomwear Asset',
    description:
      'A pants and bottoms catalog item for everyday styling. Confirm the exact type, fabric, fit and waist sizing before publishing.',
  },
];

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const rootFolder = process.env.CLOUDINARY_ROOT_FOLDER || 'commerceos';

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Product asset seed requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.',
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
  return { rootFolder };
}

/**
 * Imports local product photos as optional, repeatable review-first fixtures.
 * This seed is deliberately separate from the core product seed.
 * Product identity is anchored to ProductImage.publicId, never to a product name
 * that may also be used by another seed or by a real catalog entry.
 */
export async function seedProductAssets(): Promise<void> {
  const { rootFolder } = getCloudinaryConfig();
  const assetsRoot = resolve(process.cwd(), '../product-assets');
  const categories = await prisma.category.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true },
  });
  const categoryMap = new Map(
    categories.map((category) => [category.name.toLowerCase(), category.id]),
  );

  let processed = 0;

  for (const assetCategory of assetCategories) {
    const categoryId = categoryMap.get(
      assetCategory.categoryName.toLowerCase(),
    );
    if (!categoryId) {
      throw new Error(
        `Required category "${assetCategory.categoryName}" was not found. Run seedCategories first.`,
      );
    }

    const directory = join(assetsRoot, assetCategory.folder);
    const files = (await readdir(directory, { withFileTypes: true }))
      .filter(
        (entry) => entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name),
      )
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    for (const [index, fileName] of files.entries()) {
      const filePath = join(directory, fileName);
      const extension = extname(fileName);
      const sourceName = basename(fileName, extension);
      const sequence = String(index + 1).padStart(2, '0');
      const productName = `${assetCategory.titlePrefix} ${sequence}`;
      const folder = `${rootFolder}/products/${assetCategory.folder}`;
      const publicId = `${folder}/${sourceName}`;

      const uploaded = await cloudinary.uploader.upload(filePath, {
        resource_type: 'image',
        folder,
        public_id: sourceName,
        overwrite: true,
        unique_filename: false,
        use_filename: false,
        tags: ['commerceos-seed', 'product-catalog', assetCategory.folder],
      });

      // Find the owning product by this asset's stable image identity.
      // Never look up by product name: other seeds may use similar names.
      const existingImage = await prisma.productImage.findUnique({
        where: { publicId },
        select: { productId: true },
      });

      const productData = {
        name: productName,
        subDescription: `${assetCategory.categoryName} imported image ${sequence}`,
        description: assetCategory.description,
        purchasePrice: new Prisma.Decimal(0),
        sellingPrice: new Prisma.Decimal(0),
        status: ProductStatus.PROPOSED,
        categoryId,
      };

      const product = existingImage
        ? await prisma.product.update({
            where: { id: existingImage.productId },
            data: productData,
            select: { id: true },
          })
        : await prisma.product.create({
            data: productData,
            select: { id: true },
          });

      await prisma.productImage.upsert({
        where: { publicId },
        update: {
          productId: product.id,
          imageUrl: uploaded.secure_url,
          sortOrder: 0,
        },
        create: {
          productId: product.id,
          imageUrl: uploaded.secure_url,
          publicId,
          sortOrder: 0,
        },
      });

      processed += 1;
      console.log(`  ✓ ${productName} (${assetCategory.categoryName})`);
    }
  }

  console.log(
    `Product asset seed completed. Processed ${processed} local images as PROPOSED products.`,
  );
}
