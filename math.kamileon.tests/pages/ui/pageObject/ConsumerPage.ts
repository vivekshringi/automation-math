import { type Page } from '@playwright/test';
import { BasePage } from '../BasePage';

export class ConsumerPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async hoverOn(selection: string) {
    const child = this.page.locator('button.dropdown-toggle').getByText(selection, { exact: true });
    this.page.locator('.custom-dropdown').filter({ has: child }).last().hover();
  }

  async clickOn(selection: string) {
    await this.page.locator('.dropdown-menu>a.dropdown-item').filter({ hasText: selection }).last().click();
  }
}
