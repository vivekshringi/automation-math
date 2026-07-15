// import cron from 'node-cron';
import { importBaseToDB, importAllLanguageToDB } from './db-service.ts';
import { generateScreenshotsForQuestions } from './screenshots-service.ts';
import { generateSolutionsByAIInBulk } from './ai-solution-service.ts';
import { translateAll } from './translation-service.ts';
const performScheduledTask = async () => {
 
  console.log('Screenshot task started at:', new Date().toISOString());
  // await importBaseToDB();
  // await generateScreenshotsForQuestions();
  // await generateSolutionsByAIInBulk();
  // await translateAll();
  // await importAllLanguageToDB();
};

performScheduledTask().catch(error => {
  console.error('Error during scheduled task execution:', error);
});
