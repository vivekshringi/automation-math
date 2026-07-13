// tests/api-auth.spec.ts
import { test, expect } from '@playwright/test';
import { localImageToBase64, updateJsonValue } from '../../helpers/support';

test.describe('Get AI Solution', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let api: any;
  let token: string;

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({
      baseURL: 'http://localhost:3000', // Replace with your API base URL
    });

    const loginResponse = await api.post('/community/api/login', {
      data: {
        email: 'register-test1@example.com',
        password: 'Password',
      },
    });

    expect(loginResponse.ok()).toBeTruthy();

    const loginBody = await loginResponse.json();
    token = loginBody.token;
    console.log('Login successful, token received:', token);
    api = await playwright.request.newContext({
      baseURL: process.env.API_BASE_URL,
      extraHTTPHeaders: {
        cookie: `Authorization=${token};role=admin; email=register-test1%40example.com`,
        Accept: 'application/json',
      },
    });
  });

  test.afterAll(async () => {
    await api.dispose();
  });

  test('if login works with valid credentials', async () => {
    const imagePath = await localImageToBase64('../screenshots/1.png');
    const data = {
      imageData: imagePath,
      mimeType: 'image/png',
      model: 'gpt-4',
    };
    console.log('Sending request to AI service with data:', data);
    const response = await api.post('http://localhost:3000/community/api/admin-ai/solve', {
      data: data,
    });
    expect(response.status()).toBe(200);
    const responseBody = await response.json();
    console.log('AI Solution Response:', responseBody);
    updateJsonValue('../screenshots/ai_result.json', 1, 'hint', responseBody.hint);
    updateJsonValue('../screenshots/ai_result.json', 1, 'solution', responseBody.solution);
  });
});