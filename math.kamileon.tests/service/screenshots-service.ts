import { chromium } from 'playwright-core';
import { updateJsonValue, readJSON } from '../helpers/support.ts';
import path from 'path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDir = path.resolve(__dirname, '../screenshots');
const baseUrl = process.env.APPLICATION_URL || 'http://localhost:3000'; // Replace with your API base URL// Replace with your API endpoint

async function generateScreenshotsForQuestions() {
  try {
    console.log('[Playwright] Starting screenshot generation flow.');
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    const page = await context.newPage();
    const testURL = `${baseUrl}/community/login`;
    await page.goto(testURL);
    console.log(`[Playwright] Navigated to ${testURL}`);
    if (await page.locator('button.accept-all').isVisible()) {
      await page.click('button.accept-all');
      console.log('Accepted all cookies.');
    }
    await page.fill('#email', 'register-test1@example.com');
    await page.fill('#password', 'Password');
    await page.click('#loginUser');
    // eslint-disable-next-line playwright/no-wait-for-selector
    await page.waitForSelector('#logoutBtn', { timeout: 10000 });
    console.log('[Playwright] Login successful, logout button is visible.');
    const questions = await page.locator('button.question-btn').all();
    console.log(`[Playwright] Found ${questions.length} question buttons on the page.`);
    const count = (await readJSON(`${screenshotsDir}/count_for_screenshot.json`))['count'];
    for (let i = 0; i <= questions.length - 1; i++) {
      if (i >= count) {
        const questionText = await questions[i].textContent();
        console.log(`[Playwright] Capturing screenshot for question ${i + 1}: ${questionText}`);
        await questions[i].click();
        await page.locator('.question-workspace').screenshot({ path: `${screenshotsDir}/${i + 1}.png` });
        console.log(`[Playwright] Screenshot taken for question: ${questionText}`);
      }
    }
    console.log('[Playwright] Screenshot generation flow completed.');
    await updateJsonValue(`${screenshotsDir}/count_for_screenshot.json`, 'count', questions.length.toString());
    console.log(`Count is updated to ${questions.length} in count_for_screenshot.json.`);
    await browser.close();
    console.log(`[Playwright] Browser closed after screenshot generation.`);
  } catch (error) {
    console.error(`[Playwright] Error processing question screenshot`, error);
  }
}

export { generateScreenshotsForQuestions };
