/**
 * Standalone CLI Seed Script (Email-Scoped)
 * Usage:
 *   npm run seed -- --email=you@gmail.com
 *   npm run seed -- --email=you@gmail.com --force
 */
const { initStorage } = require('./storage');

async function run() {
  const force = process.argv.includes('--force') || process.argv.includes('-f');
  const emailArg = process.argv.find((arg) => arg.startsWith('--email='));
  const ownerEmail = (emailArg ? emailArg.slice('--email='.length) : 'demo@jobjob.app')
    .trim()
    .toLowerCase();

  const storage = await initStorage();
  const result = await storage.seed({ force, ownerEmail });

  if (result.seeded) {
    console.log(
      `[JOBJOB Seed] Completed (${storage.mode}) for ${ownerEmail}: ${result.counts.projects} projects, ${result.counts.tasks} tasks, ${result.counts.expenses} expenses.`
    );
  } else {
    console.log(
      `[JOBJOB Seed] Skipped (${storage.mode}) for ${ownerEmail}: already has ${result.counts.projects} projects. Use --force to overwrite.`
    );
  }

  process.exit(0);
}

run().catch((err) => {
  console.error('[JOBJOB Seed] Error:', err);
  process.exit(1);
});
