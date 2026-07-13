import { Page } from '@playwright/test';
import { LoginPage } from '../pages/ui/pageObject/LoginPage';
import { WizardPage } from '../pages/ui/pageObject/WizardPage';
import { HomePage } from '../pages/ui/pageObject/HomePage';
import { ConsumerPage } from '../pages/ui/pageObject/ConsumerPage';

export class POMFixtures {
  loginPage: LoginPage;
  homePage: HomePage;
  consumerPage: ConsumerPage;
  wizardPage: WizardPage;
  constructor(page: Page) {
    this.loginPage = new LoginPage(page);
    this.homePage = new HomePage(page);
    this.consumerPage = new ConsumerPage(page);
    this.wizardPage = new WizardPage(page);
  }
}
