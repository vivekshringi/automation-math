import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from '../BasePage';
import { HeaderComponent } from '../components/HeaderComponent';

export class WizardPage extends BasePage {
  public readonly pageTitle: Locator;
  public readonly wizardPageTitle: Locator;
  public readonly successMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.pageTitle = page.getByTestId('page_title');
    this.wizardPageTitle = page.getByTestId('wizard_page_title');
    this.successMessage = page.getByTestId('toaster_message_success');
  }

  async getTitle() {
    await this.pageTitle.textContent();
  }

  async verifyStep(pageTitle: string) {
    await expect(this.wizardPageTitle).toHaveText(pageTitle, { timeout: 15000 });
    await expect(this.page.locator('.progress-bar--active').locator('.progress-bar--label')).toHaveText(pageTitle, {
      timeout: 15000,
    });
  }

  getHeader(): HeaderComponent {
    return new HeaderComponent(this.page);
  }

  async verifySuccess() {
    await expect(this.successMessage).toBeVisible({ timeout: 15000 });
  }
}
