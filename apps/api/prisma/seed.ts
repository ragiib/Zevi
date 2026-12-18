import { Prisma, PrismaClient } from '@prisma/client';
import { SETTING_KEYS, SETTINGS_REGISTRY, SettingScopeType } from '@zevi/shared';

export async function seedDefaultSettings(prisma: PrismaClient): Promise<{
  inserted: number;
  skipped: number;
}> {
  let inserted = 0;
  let skipped = 0;

  for (const key of SETTING_KEYS) {
    const def = SETTINGS_REGISTRY[key];
    const result = await prisma.$executeRaw`
      INSERT INTO "settings" ("key", "scope_type", "scope_id", "value", "version")
      VALUES (
        ${def.key},
        ${SettingScopeType.GLOBAL},
        NULL,
        ${JSON.stringify(def.defaultValue)}::jsonb,
        1
      )
      ON CONFLICT ("key", "scope_type", "scope_id") DO NOTHING
    `;

    if (result === 1) {
      inserted += 1;
    } else {
      skipped += 1;
    }
  }

  return { inserted, skipped };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const summary = await seedDefaultSettings(prisma);
    process.stdout.write(
      JSON.stringify({
        event: 'db.seed.complete',
        inserted: summary.inserted,
        skipped: summary.skipped,
      }) + '\n',
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    const message = err instanceof Prisma.PrismaClientKnownRequestError ? err.message : String(err);
    process.stderr.write(`db:seed failed: ${message}\n`);
    process.exit(1);
  });
}
