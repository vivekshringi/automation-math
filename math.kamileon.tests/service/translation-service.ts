import { request } from 'playwright-core';
import { writeJSONFile } from '../helpers/support.ts';
import { expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../screenshots');
const baseUrl = 'http://localhost:3002'; // Replace with your API base URL// Replace with your API endpoint
const prioLanguage = ['PT-BR', 'RU', 'ZH'];
async function translate(fileName: string, sourceLang: string, targetLang: string) {
  const fullPath = path.join(screenshotsDir, fileName);
  const binaryData = await readFile(fullPath);
  const api = await request.newContext({
    baseURL: baseUrl, // Replace with your API base URL
  });
  const translateResponse = await api.post('/translate-file', {
    multipart: {
      file: {
        name: path.basename(fullPath),
        mimeType: 'application/json',
        buffer: binaryData,
      },
      sourceLang: sourceLang,
      targetLang: targetLang,
    },
  });
  console.log(
    `[Translation] Translation request sent for file: ${fileName}, sourceLang: ${sourceLang}, targetLang: ${targetLang}`,
  );
  expect(translateResponse.ok()).toBeTruthy();
  console.log('[Translation] Translation response status:', translateResponse.status());
  await writeJSONFile(
    path.join(screenshotsDir, `questions_${targetLang.toLowerCase()}.json`),
    await translateResponse.json(),
  );
  console.log(`[Translation] Successfully translated and saved to questions_${targetLang.toLowerCase()}.json`);
  await api.dispose();
}

async function translateAll(fileName: string, sourceLang: string) {
  for (const targetLang of prioLanguage) {
    if (targetLang !== sourceLang) {
      await translate(fileName, sourceLang, targetLang);
    }
  }
}
export { translate, translateAll };
