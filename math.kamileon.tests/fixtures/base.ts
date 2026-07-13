import { test as base } from '@playwright/test';
import { POMFixtures } from './POMFixtures';

type Fixtures = {
  ui: POMFixtures;
};

export const test = base.extend<Fixtures>({
  ui: async ({ page }, use) => {
    await use(new POMFixtures(page));
  }
});
