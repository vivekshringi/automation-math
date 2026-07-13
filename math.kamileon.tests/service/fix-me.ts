import { chromium, request } from 'playwright-core';
import {
  updateJsonValue,
  localImageToBase64,
  readJSON,
  updateJsonValueInArray,
  writeJSONFile,
} from '../helpers/support.js';
import { expect } from '@playwright/test';
import path from 'path';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readFile } from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../screenshots');
const baseUrl = 'http://localhost:3000'; // Replace with your API base URL
const apiEndpoint = '/community/api/admin-ai/solve'; // Replace with your API endpoint

async function generateAIHintsAndSolutions(fileName: string, model = 'gpt-4o-mini') {
  try {
    const fullPath = path.join(screenshotsDir, fileName);
    console.log(`[AI] Starting hint/solution generation for ${fileName} using model ${model}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let api: any = await request.newContext({
      baseURL: baseUrl, // Replace with your API base URL
    });

    const loginResponse = await api.post('/community/api/login', {
      data: {
        email: 'register-test1@example.com',
        password: 'Password',
      },
    });
    expect(loginResponse.ok()).toBeTruthy();
    console.log('Login response status:', loginResponse.status());
    const loginBody = await loginResponse.json();
    const token = loginBody.token;
    console.log('[AI] Login successful, token received for admin session.');
    api = await request.newContext({
      baseURL: baseUrl,
      extraHTTPHeaders: {
        cookie: `Authorization=${token};role=admin; email=register-test1%40example.com`,
        Accept: 'application/json',
      },
    });
    console.log('[AI] Authenticated request context created for AI solve endpoint.');
    const imagePath = await localImageToBase64(fullPath); //../screenshots/1.png
    const data = {
      imageData: imagePath,
      mimeType: 'image/png',
      model: model,
    };
    console.log(`[AI] Sending request to AI service for ${fullPath}`);
    const response = await api.post(apiEndpoint, {
      data: data,
    });
    expect(response.status()).toBe(200);
    console.log('[AI] AI service response status:', response.status());
    const responseBody = await response.json();
    console.log('[AI] AI solution response received. Updating questions.json.');
    const pathInfo = path.parse(fullPath);
    const questionId = parseInt(pathInfo.name, 10); // Assuming the file name is the question ID
    await updateJsonValueInArray(path.join(screenshotsDir, 'questions.json'), questionId, 'hint', responseBody.hint);
    await updateJsonValueInArray(path.join(screenshotsDir, 'questions.json'), questionId, 'solution', responseBody.solution);
    console.log(`[AI] Updated hint and solution for question ${questionId}`);
  } catch (error) {
    console.error('Error generating AI hints and solutions:', error);
  }
}

async function generateAIHintsAndSolutionsForFormat(format = 'png') {
  const expectedExtension = `.${format.toLowerCase()}`;
  console.log(`[AI] Scanning screenshots directory for ${expectedExtension} files.`);

  const entries = await readdir(screenshotsDir, { withFileTypes: true });
  const imageFiles = entries
    .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith(expectedExtension))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  console.log(`Found ${imageFiles.length} ${format.toLowerCase()} files in ${screenshotsDir}`);
  let count = await readJSON(`${screenshotsDir}/count.json`, 'count');
  console.log(`[AI] Resume counter loaded from count.json: ${count}`);
  if (count !== imageFiles.length) {
    for (count; count < imageFiles.length; count++) {
      const fileName = imageFiles[count];
      console.log(`[AI] Processing ${fileName} (${count + 1}/${imageFiles.length})`);
      await generateAIHintsAndSolutions(fileName); // You can change the model if needed
      await new Promise(resolve => setTimeout(resolve, 10000)); // Wait for 10 seconds between requests
    }
    await updateJsonValue(`${screenshotsDir}/count.json`, 'count', count);
    console.log('[AI] count.json updated after AI processing batch.');
  } else {
    console.log('[AI] No pending screenshot files to process.');
  }
}

async function generateScreenshots() {
  try {
    console.log('[AI] Starting screenshot generation flow.');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    const page = await context.newPage();
    const testURL = `${baseUrl}/community/login`;
    await page.goto(testURL);
    console.log(`Navigated to ${testURL}`);
    // eslint-disable-next-line playwright/no-conditional-in-test
    if (await page.locator('button.accept-all').isVisible()) {
      await page.click('button.accept-all');
      console.log('Accepted all cookies.');
    }
    await page.fill('#email', 'register-test1@example.com');
    await page.fill('#password', 'Password');
    await page.click('#loginUser');
    await expect(page.locator('#logoutBtn')).toBeVisible({ timeout: 5000 });
    console.log('Login successful, logout button is visible.');
    const questions = await page.locator('button.question-btn').all();
    console.log(`[AI] Found ${questions.length} question buttons on the page.`);
    const count = await readJSON(`${screenshotsDir}/count.json`, 'count');
    for (let i = 0; i <= questions.length - 1; i++) {
      if (i >= count) {
        const questionText = await questions[i].textContent();
        console.log(`Capturing screenshot for question ${i + 1}: ${questionText}`);
        await questions[i].click();
        await page.locator('.question-workspace').screenshot({ path: `${screenshotsDir}/${i + 1}.png` });
        console.log(`Screenshot taken for question: ${questionText}`);
      }
    }
    console.log('Screenshot generation flow completed.');
    await updateJsonValue(`${screenshotsDir}/count.json`, 'count', questions.length.toString());
    console.log(`Count is updated to ${questions.length}.`);
    await browser.close();
    console.log(`Browser closed after screenshot generation.`);
  } catch (error) {
    console.error(`Error processing question screenshot`, error);
  }
}

async function translate(fileName: string, sourceLang: string, targetLang: string) {
  const fullPath = path.join(screenshotsDir, fileName);
  const binaryData = await readFile(fullPath);
  const baseUrl = 'http://localhost:3002'; // Replace with your API base URL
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
  expect(translateResponse.ok()).toBeTruthy();
  console.log('Translate response status:', translateResponse.status());
  await writeJSONFile(path.join(screenshotsDir, `questions_${targetLang}.json`), await translateResponse.json());
  await api.dispose();
}
export { generateAIHintsAndSolutions, generateAIHintsAndSolutionsForFormat, generateScreenshots, translate };
