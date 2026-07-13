import { test, expect } from '@playwright/test';

test('ai input to solve problems', async ({ page }) => {
  const testURL = 'http://localhost:3000/community/login';
  await page.goto(testURL);
  console.log(`Navigated to ${testURL}`);
  // eslint-disable-next-line playwright/no-conditional-in-test
  if (await page.locator('button.accept-all').isVisible()) {
    await page.click('button.accept-all');
    console.log('Accepted all cookies.');
  }
  await page.type('#email', 'register-test1@example.com');
  await page.type('#password', 'Password');
  await page.click('#loginUser');
  await expect(page.locator('#logoutBtn')).toBeVisible({ timeout: 5000 });
  console.log('Login successful, logout button is visible.');
  const questions = await page.locator('button.question-btn').all();
  for (const question of questions) {
    try {
      await question.click();
      await page
        .locator('.question-workspace')
        .screenshot({ path: `./screenshots/${await question.textContent()}.png` });
      console.log(`Screenshot taken for question: ${await question.textContent()}`);
    } catch (error) {
      console.error(`Error processing question: ${await question.textContent()}`, error);
    }
  }
});
