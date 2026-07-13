import { expect, Locator, type Page } from '@playwright/test';
import path from 'path';
import * as dotenv from 'dotenv';
import { BasePage } from '../BasePage';
dotenv.config();

const authFile = path.join(__dirname, '../../../.auth/');

export class LoginPage extends BasePage {
  public readonly usernameInput: Locator;
  public readonly passwordInput: Locator;

  constructor(page: Page) {
    super(page);
    this.usernameInput = page.locator('input[id="username"]');
    this.passwordInput = page.locator('input[id="password"]');
  }

  async goto() {
    await this.page.goto('/');
    return this;
  }

  async login(email: string, password: string) {
    await this.goto();
    await this.usernameInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    await this.page.waitForURL('**/secured/index.html#module-pc_string_desk');
    await expect(this.userNameInMenu).toHaveText(process.env.USERNAME_MENU!, { timeout: 15000 });
    await this.page.context().storageState({ path: authFile + `${email}.json` });
  }
}
