import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {createApiApp} from './server/app.ts';
import {startTelegramBot} from './server/bot.ts';
import {
  createFirestoreStore,
  hasFirestoreServiceAccount,
} from './server/firestoreStore.ts';
import {createSqliteStore} from './server/sqliteStore.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const useFirestore = hasFirestoreServiceAccount();
  const store = useFirestore ? createFirestoreStore() : createSqliteStore();
  console.log(
    `[Numbers Center] Ma'lumotlar bazasi: ${
      useFirestore ? 'Firebase Firestore' : 'Local SQLite'
    }`
  );

  const app = createApiApp(store);

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Numbers Center] Server http://0.0.0.0:${PORT} da ishlamoqda`);
    void startTelegramBot(store);
  });
}

void startServer();
