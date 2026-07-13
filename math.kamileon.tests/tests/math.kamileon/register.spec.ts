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

  test('----------------------if new user can be registered successfully', async () => {
    const data = {
      username: faker.string.alphanumeric({ length: { min: 3, max: 16 } }),
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(201);
    const responseObject = await response.json();
    expect(responseObject).toHaveProperty('message', 'User registered successfully');
    expect(responseObject).toHaveProperty('note', 'Check your email for verification link');
    expect(responseObject).toHaveProperty('insertId', expect.any(Number));
  });

  test('--------------------(Test)-----------if a user tries to register again with already registered email', async () => {
    const data = {
      username: faker.string.alphanumeric({ length: { min: 3, max: 16 } }),
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(201);
    const response1 = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response1.status()).toBe(409);
    const responseObject1 = await response1.json();
    expect(responseObject1).toHaveProperty('message', 'Email address already registered');
  });

  test('--------------------(Test)------------------------------if registration fails when username is not alphanumeric', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 3, max: 16 } })}${faker.string.symbol()}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Username must contain only letters and numbers');
  });

  test('--------------------(Test)------------------------------if registration fails when email format is not correct', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 3, max: 16 } })}`,
      email: 'invalid-email-format',
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Enter a valid email');
  });

  test('--------------------(Test)------------------------------if registration fails when username is too short', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 1, max: 2 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };

    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Username must be between 3 to 16 characters');
  });

  test('--------------------(Test)------------------------------if registration fails when username is too long', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 17, max: 20 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: faker.string.alphanumeric({ length: { min: 6, max: 20 } }),
    };

    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Username must be between 3 to 16 characters');
  });

  test('--------------------(Test)------------------------------if registration fails when password is too long', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 3, max: 16 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: `${faker.string.alphanumeric({ length: { min: 21, max: 25 } })}`,
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Password must be between 6 to 20 characters');
  });

  test('--------------------(Test)------------------------------if registration fails when password is too short', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 3, max: 16 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: `${faker.string.alphanumeric({ length: { min: 1, max: 5 } })}`,
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors[0]).toHaveProperty('msg', 'Password must be between 6 to 20 characters');
  });

  test('--------------------(Test)------------------------------if registration fails with multiple invalid fields', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 1, max: 2 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: `${faker.string.alphanumeric({ length: { min: 1, max: 5 } })}`,
    };
    const response = await api.post(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(400);
    const responseObject = await response.json();
    expect(responseObject.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ msg: 'Username must be between 3 to 16 characters' }),
        expect.objectContaining({ msg: 'Password must be between 6 to 20 characters' }),
      ])
    );
  });

  test('--------------------(Test)------------------------------if registration fails if correct method is not used', async () => {
    const data = {
      username: `${faker.string.alphanumeric({ length: { min: 3, max: 16 } })}`,
      email: faker.internet.email({ provider: 'test.math.kamileon.de' }),
      password: `${faker.string.alphanumeric({ length: { min: 6, max: 20 } })}`,
    };
    const response = await api.get(REGISTER_URL, {
      data: data,
    });
    expect(response.status()).toBe(405);
  });
});
