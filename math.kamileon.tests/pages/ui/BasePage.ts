import { Page, Locator } from 'playwright';
import { HeaderComponent } from './components/HeaderComponent';
import { expect } from '@playwright/test';

export abstract class BasePage {
  protected readonly page: Page;
  public readonly logOutButton: Locator;
  public readonly userNameInMenu: Locator;
  public readonly submitButton: Locator;
  public readonly usernameInput: Locator;
  public readonly passwordInput: Locator;
  public readonly nextButton: Locator;
  public readonly backButton: Locator;
  public readonly saveButton: Locator;
  public readonly addressSearchField: Locator;
  public readonly searchResultList: Locator;

  constructor(page: Page) {
    this.page = page;
    this.logOutButton = page.locator('ul.user-menu a[href*="#logout"]');
    this.userNameInMenu = page.getByTestId('user-menu-name');
    this.submitButton = page.locator('button[id="login_button"]');
    this.usernameInput = page.locator('input[id="username"]');
    this.passwordInput = page.locator('input[id="password"]');
    this.nextButton = page.getByTestId('wizard_next');
    this.backButton = page.locator('[lvn_href="#function-goBack"]');
    this.saveButton = page.getByTestId('wizard_save_button');
    this.addressSearchField = page.locator('input[name="address_search_field"]');
    this.searchResultList = page.getByTestId('search_result_list');
  }

  async login(email: string, password: string) {
    await this.usernameInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    await this.page.waitForURL('**/secured/index.html#module-pc_string_desk');
    await expect(this.userNameInMenu).toHaveText(process.env.USERNAME_MENU!, { timeout: 15000 });
  }

  async logout() {
    await this.userNameInMenu.click();
    await this.logOutButton.click({ timeout: 10000 });
    await expect(this.submitButton).toBeVisible({ timeout: 10000 });
  }

  async getLoggedInUser() {
    await this.userNameInMenu.waitFor();
    return this.userNameInMenu.textContent();
  }

  async navigateTo(Locator: Locator) {
    await Locator.click();
  }

  async clickNextButton() {
    await this.nextButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async clickBackButton() {
    await this.backButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async clickSaveButton() {
    await this.saveButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async selectRadioButton(Label: string, option: string) {
    await this.page
      .locator('span.top-label', { hasText: Label })
      .locator('xpath=following-sibling::div')
      .getByLabel(option)
      .locator('xpath=following-sibling::label')
      .click();
  }

  async selectOption(Label: string, option: string) {
    await this.page
      .locator('span.top-label', { hasText: Label })
      .locator('xpath=following-sibling::div')
      .locator('select')
      .selectOption({ label: option });
  }

  async fillValue(Label: string, value: string) {
    await this.page.locator('span.top-label', { hasText: Label }).locator('xpath=following-sibling::input').clear();
    await this.page.locator('span.top-label', { hasText: Label }).locator('xpath=following-sibling::input').fill(value);
  }

  async fillName(Label: string, value: string) {
    await this.page.locator('input[name="name"]').first().clear();
    await this.page.locator('input[name="name"]').first().fill(value);
  }

  async selectMonthByPrefix(prefix: string) {
    const monthCombobox = this.page.getByRole('combobox').nth(1);
    const monthOption = monthCombobox.locator(`option[value^="${prefix}"]`).first();
    const monthValue = await monthOption.getAttribute('value');
    await monthCombobox.selectOption(monthValue);
  }

  async selectYearBySuffix(suffix: string) {
    const yearCombobox = this.page.getByRole('combobox').nth(2);

    const upArrow = yearCombobox.locator('option:has-text("▲")');

    let targetOption = yearCombobox.locator(`option[value$="${suffix}"]`);

    for (let i = 0; i < 50; i++) {
      if ((await targetOption.count()) > 0) break;

      const upValue = await upArrow.getAttribute('value');

      await yearCombobox.selectOption(upValue);

      targetOption = yearCombobox.locator(`option[value$="${suffix}"]`);
    }

    const yearValue = await targetOption.first().getAttribute('value');
    await yearCombobox.selectOption(yearValue);
  }

  async fillDate(date: string) {
    const [day, month, year] = date.split('.').map((part) => part.trim());
    await this.page.locator('.icon.icon-date').click();
    await this.selectMonthByPrefix(month);
    await this.selectYearBySuffix(year); // Enter the date of birth
    await this.page.getByRole('link', { name: day }).click();
  }

  async setInputFile(filePath: string) {
    const responsePromise = this.page.waitForResponse(
      (response) => response.url().includes('/IDocuments/Upload/') && response.status() === 200,
    );
    await this.page.locator('[lvn_id="document_node_0"] input[type="file"]').setInputFiles(filePath);
    await responsePromise;
  }

  async searchAddress(address: string) {
    const responsePromise = this.page.waitForResponse(
      (response) => response.url().includes('/IRwoAddress/SearchAddresses') && response.status() === 200,
    );
    await this.addressSearchField.click();
    await this.addressSearchField.type(address);
    await responsePromise;
    await expect(this.searchResultList).toBeVisible({ timeout: 15000 });
    const searchResults = await this.searchResultList.locator('.has-location').allTextContents();
    console.log('Search Results:', searchResults);
    const matchingResult = searchResults.find(result => result.includes(address));
    if (matchingResult) {
      console.log(`Clicking on matching result: ${matchingResult}`);
      await this.searchResultList.locator('.has-location', { hasText: matchingResult }).click();
    } else {
      throw new Error(`Address "${address}" not found in search results`);
    }
  }

  //as the header is shared across all pages we make it available on any page
  getHeader(): HeaderComponent {
    return new HeaderComponent(this.page);
  }
}
