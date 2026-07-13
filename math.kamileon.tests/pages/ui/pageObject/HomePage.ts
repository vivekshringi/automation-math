import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '../BasePage';

export class HomePage extends BasePage {
  public readonly start_installer_from_desk: Locator;
  public readonly start_consumer_from_desk: Locator;
  public readonly start_onboarding_from_desk: Locator;
  constructor(page: Page) {
    super(page);
    this.start_installer_from_desk = page.getByTestId('start_installer_from_desk');
    this.start_consumer_from_desk = page.getByTestId('start_consumer_from_desk');
    this.start_onboarding_from_desk = page.getByTestId('start_onboarding_from_desk');
  }

  async goto() {
    await this.page.goto('/secured/index.html#module-pc_str');
    return this;
  }

  async getURL() {
    const url = this.page.url();
    return url;
  }

  async selectTo(Selection: string) {
    if (Selection === 'Anschluss- & Inbetriebsetzungsportal') {
      await this.start_consumer_from_desk.click();
      await this.page.waitForURL('**/secured/index.html#module-consumer');
    } else if (Selection === 'Installateurportal') {
      await this.start_installer_from_desk.click();
      await this.page.waitForURL('**/secured/index.html#module-installer');
    } else if (Selection === 'Mehr Funktionen benötigt?') {
      await this.start_onboarding_from_desk.click();
      await this.page.waitForURL('**/secured/index.html#module-onboarding');
    } else {
      throw new Error(`Invalid selection: ${Selection}`);
    }
  }
}
