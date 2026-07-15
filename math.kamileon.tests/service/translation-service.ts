import { request } from 'playwright-core';
import { fileCheck, writeJSONFile } from '../helpers/support.ts';
import { expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../screenshots');
const prioLanguage = process.env.LANGUAGES
  ? process.env.LANGUAGES.split(',')
  : ['FR', 'IT', 'ES', 'HI', 'ZH', 'NL', 'PL', 'JP', 'PT-PT', 'RU'];
async function translate(fileName: string, sourceLang: string, targetLang: string) {
  const fullPath = path.join(process.env.TRANSLATE_DIR || '../translation', fileName);
  const binaryData = await readFile(fullPath);
  const api = await request.newContext({
    baseURL: process.env.TRANSLATION_API_URL, // Replace with your API base URL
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

async function translateAll(fileName: string = 'questions.json', sourceLang: string = 'EN') {
  const fileExists = await fileCheck(fileName, process.env.TRANSLATE_DIR || '../translation');
  console.log(`${process.env.TRANSLATE_DIR}`);
  console.log(`[Translation] Checking if file exists: ${fileName} - ${fileExists ? 'Found' : 'Not Found'}`);
  if (fileExists) {
    for (const targetLang of prioLanguage) {
      if (targetLang !== sourceLang) {
        await translate(fileName, sourceLang, targetLang);
      }
    }
  }
}
export { translate, translateAll };
