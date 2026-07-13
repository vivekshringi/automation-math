// import cron from 'node-cron';
import { translateAll } from './translation-service.ts';
import { generateSolutionsByAIInBulk } from './ai-solution-service.ts';
import { generateScreenshotsForQuestions } from './screenshots-service.ts';

const performScheduledTask = async () => {
  console.log('Screenshot task started at:', new Date().toISOString());
  await generateScreenshotsForQuestions();
  console.log('Screenshot tasks completed at:', new Date().toISOString());
  console.log('Translation tasks started at:', new Date().toISOString());
  await translateAll('questions.json', 'EN');
  console.log('Translation tasks completed at:', new Date().toISOString());
  console.log('AI solution generation tasks started at:', new Date().toISOString());
  await generateSolutionsByAIInBulk('png');
  console.log('AI solution generation tasks completed at:', new Date().toISOString());
};

performScheduledTask().catch(error => {
  console.error('Error during scheduled task execution:', error);
});
