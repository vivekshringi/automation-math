import { request } from 'playwright-core';
import { updateJsonValue, localImageToBase64, readJSON, updateJsonValueInArray } from '../helpers/support.ts';
import { expect } from '@playwright/test';
import path from 'path';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../screenshots');
const translationDir = path.resolve(__dirname, '../translation');
const baseUrl = 'http://localhost:3000'; // Replace with your API base URL
const apiEndpoint = '/community/api/admin-ai/solve'; // Replace with your API endpoint

async function generateSolutionByAI(imageName: string, model = 'gpt-4o-mini') {
  try {
    const fullPath = path.join(screenshotsDir, imageName);
    console.log(`[AI] Starting hint/solution generation for ${imageName} using model ${model}`);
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
    console.log('[AI] Login response status:', loginResponse.status());
    const loginBody = await loginResponse.json();
    const token = loginBody.token;
    console.log('[AI] Login as admin is successful, token received for the session.');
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
    console.log(`[AI] Image is converted to Base64 for ${fullPath}`);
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
    await updateJsonValueInArray(path.join(translationDir, 'questions.json'), questionId, 'hint', responseBody.hint);
    await updateJsonValueInArray(
      path.join(translationDir, 'questions.json'),
      questionId,
      'solution',
      responseBody.solution,
    );
    console.log(`[AI] Updated hint and solution for question ${questionId}`);
  } catch (error) {
    console.error('Error generating AI hints and solutions:', error);
  }
}

async function generateSolutionsByAIInBulk(format = 'png') {
  const expectedExtension = `.${format.toLowerCase()}`;
  console.log(`[AI] Scanning screenshots directory for ${expectedExtension} files in ${screenshotsDir} folder`);
  const entries = await readdir(screenshotsDir, { withFileTypes: true });
  const imageFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(expectedExtension))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  console.log(`[AI] Found ${imageFiles.length} ${format.toLowerCase()} files in ${screenshotsDir}`);
  let count = (await readJSON(`${screenshotsDir}/count_for_ai.json`))['count'];
  console.log(`[AI] Resume counter loaded from count_for_ai.json: ${count}`);
  if (count !== imageFiles.length) {
    for (count; count < imageFiles.length; count++) {
      const fileName = imageFiles[count];
      console.log(`[AI] Processing ${fileName} (${count + 1}/${imageFiles.length})`);
      await generateSolutionByAI(fileName); // You can change the model if needed
      await new Promise((resolve) => setTimeout(resolve, 10000)); // Wait for 10 seconds between requests
    }
    await updateJsonValue(`${screenshotsDir}/count_for_ai.json`, 'count', count);
    console.log('[AI] count_for_ai.json updated after AI processing batch.');
  } else {
    console.log('[AI] No pending screenshot files to process.');
  }
}

export { generateSolutionByAI, generateSolutionsByAIInBulk };
