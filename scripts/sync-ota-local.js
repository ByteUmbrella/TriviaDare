const fs = require('fs');
const path = require('path');

const MANIFEST_URL =
  'https://firebasestorage.googleapis.com/v0/b/triviadare-92612.firebasestorage.app/o/packs%2Fmanifest.json?alt=media';

const ROOT_DIR = path.resolve(__dirname, '..');

async function downloadFile(url, destPath) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buffer);
}

async function syncOtaToLocal() {
  console.log('Fetching live OTA manifest...');
  const res = await fetch(MANIFEST_URL, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to fetch manifest.json (HTTP ${res.status})`);
  }

  const manifest = await res.json();
  const livePacks = (manifest.packs || []).filter(
    (p) => !p.status || p.status === 'live'
  );

  if (livePacks.length === 0) {
    console.log('No live OTA packs found in manifest.json.');
    return;
  }

  console.log(
    `Found ${livePacks.length} live pack(s) in Manifest v${manifest.manifestVersion || 1}:\n`
  );

  for (const pack of livePacks) {
    const isDare = pack.category === 'dare' || pack.packType === 'dares';
    const isFree = pack.isPaid === false;

    const jsonDest = isDare
      ? path.join(ROOT_DIR, 'Packs', 'DaresOnly', `${pack.id}.json`)
      : path.join(
          ROOT_DIR,
          'Packs',
          'TriviaDare',
          isFree ? 'GenericPacks' : 'PremiumPacks',
          `${pack.id}.json`
        );

    const artDest = isDare
      ? path.join(ROOT_DIR, 'assets', 'DaresOnly', `${pack.id}.webp`)
      : path.join(ROOT_DIR, 'assets', 'TriviaPackSelection', `${pack.id}.webp`);

    if (pack.jsonUrl) {
      await downloadFile(pack.jsonUrl, jsonDest);
      console.log(`✅ JSON  -> ${path.relative(ROOT_DIR, jsonDest)}`);
    }

    if (pack.coverUrl) {
      await downloadFile(pack.coverUrl, artDest);
      console.log(`✅ Cover -> ${path.relative(ROOT_DIR, artDest)}`);
    }
  }

  console.log('\nDone! Local app folders are synced with live OTA packs.');
}

syncOtaToLocal().catch((err) => {
  console.error('❌ Sync failed:', err.message);
  process.exit(1);
});
