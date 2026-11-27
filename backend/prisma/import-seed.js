const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const file = path.join(__dirname, "seed-data.json");
  if (!fs.existsSync(file)) return console.log("No seed-data.json found.");
  const dump = JSON.parse(fs.readFileSync(file, "utf8"));

  for (const [model, rows] of Object.entries(dump)) {
    if (!prisma[model] || !Array.isArray(rows) || rows.length === 0) continue;
    let added = 0;
    for (const row of rows) {
      try {
        await prisma[model].create({ data: row });
        added++;
      } catch (_) {
        // Skip records that already exist
      }
    }
    console.log(`Seeded ${model}: ${added}/${rows.length}`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
