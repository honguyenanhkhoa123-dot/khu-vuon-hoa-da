import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function syncDistToDocs(distDir, docsDir) {
  fs.mkdirSync(docsDir, { recursive: true });

  // 1. Replace app shell files cleanly
  for (const fileName of ['index.html', '.nojekyll']) {
    const srcFile = path.join(distDir, fileName);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(docsDir, fileName));
    }
  }

  // 2. Replace hashed bundle assets & static images cleanly
  for (const dirName of ['assets', 'images']) {
    const srcSub = path.join(distDir, dirName);
    const destSub = path.join(docsDir, dirName);
    if (fs.existsSync(srcSub)) {
      fs.rmSync(destSub, { recursive: true, force: true });
      copyDirRecursive(srcSub, destSub);
    }
  }

  // 3. Copy seed data JSON ONLY when missing — NEVER overwrite live docs/data/* or docs/uploads/*
  const srcData = path.join(distDir, 'data');
  const destData = path.join(docsDir, 'data');
  if (fs.existsSync(srcData)) {
    fs.mkdirSync(destData, { recursive: true });
    for (const entry of fs.readdirSync(srcData, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const destFile = path.join(destData, entry.name);
      if (!fs.existsSync(destFile)) {
        fs.copyFileSync(path.join(srcData, entry.name), destFile);
      }
    }
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  syncDistToDocs(path.join(root, 'dist'), path.join(root, 'docs'));
  console.log('Synced dist/ -> docs/ (preserved live docs/data/* and docs/uploads/*)');
}
