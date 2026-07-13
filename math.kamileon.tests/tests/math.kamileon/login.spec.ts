// tests/api-auth.spec.ts
import { test, expect } from '@playwright/test';
import { faker } from '@faker-js/faker';

test.describe('Registration API Tests', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let api: any;
  const REGISTER_URL = '/community/api/register';
  // let token: string;

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({
      baseURL: process.env.API_BASE_URL, // Replace with your API base URL
    });

    // const loginResponse = await api.post('/auth/login', {
    //   data: {
    //     email: 'test@example.com',
    //     password: 'secret-password',
    //   },
    // });

    // expect(loginResponse.ok()).toBeTruthy();

    // const loginBody = await loginResponse.json();
    // token = loginBody.token;

    // await api.dispose();

    // api = await playwright.request.newContext({
    //   baseURL: 'https://your-api.example.com',
    //   extraHTTPHeaders: {
    //     Authorization: `Bearer ${token}`,
    //     Accept: 'application/json',
    //   },
    // });
  });

  test.afterAll(async () => {
    await api.dispose();
  });

  test('if login works with valid credentials', async () => {
    const data = {
      username: faker.string.alphanumeric({ length: { min: 3, max: 16 } }),
      email: `register-${faker.internet.email({ provider: 'test.math.kamileon.de' })}`,
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(201);
  });
});
