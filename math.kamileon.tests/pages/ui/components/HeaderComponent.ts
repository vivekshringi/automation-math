import { Page, Locator } from '@playwright/test';

export class HeaderComponent {
  protected page: Page;
  protected shoppingCartBadge: Locator;
  protected logo: Locator;

  constructor(page: Page) {
    this.page = page;
    this.shoppingCartBadge = page.locator('[data-test="shopping-cart-badge"]');
    this.logo = page.locator('.app_logo');
  }

  async getCartQtyFromBasketIcon(): Promise<string> {
    return (await this.shoppingCartBadge.textContent()) ?? '';
  }

  async waitForLogoToBeVisible(): Promise<string> {
    // eslint-disable-next-line playwright/no-wait-for-selector
    return this.page.waitForSelector('.app_logo', { state: 'visible' }).then(() => 'visible');
  }
}
