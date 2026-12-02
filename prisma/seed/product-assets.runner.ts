import { prisma } from './client.js';
import { seedProductAssets } from './product-assets.seed.js';

seedProductAssets()
  .catch((error: unknown) => {
    console.error('Product asset seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
