import pool from './../helpers/db.ts';
import path from 'path';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
//const translateDir = path.resolve(__dirname, '../translation');
async function importDataFromJSON(fileName: string, tableName: string) {
  const connection = await pool.getConnection();
  try {
    if (!fileName.endsWith('.json')) {
      throw new Error('File must be a JSON file');
    }
    const fullPath = path.join(__dirname, '../translation', fileName);
    const jsonData = JSON.parse(await readFile(fullPath, 'utf-8'));
    if (!Array.isArray(jsonData)) {
      throw new Error('JSON data must be an array of objects');
    }
    for (const record of jsonData) {
      const columns = Object.keys(record).join(', ');
      const placeholders = Object.keys(record)
        .map(() => '?')
        .join(', ');
      const values = Object.values(record);
      const sql = `INSERT INTO ${tableName} (${columns}) VALUES (${placeholders})`;
      await connection.query(sql, values);
      console.log(`Data import from ${fileName} to ${tableName} completed.`);
    }
  } catch (error) {
    console.error('Error importing data:', error);
  } finally {
    connection.release();
  }
}
async function fileCheck(fileName: string) {
  const fullPath = path.join(__dirname, '../translation', fileName);
  try {
    await readFile(fullPath);
    console.log(`[File Check] File exists: ${fileName}`);
    return true;
  } catch {
    return false;
  }
}

async function importBaseToDB() {
  if (await fileCheck('questions.json')) {
    await importDataFromJSON('questions.json', 'quizEN');
  }
}

async function importAllLanguageToDB() {
  const files = [
    { fileName: 'questions_de.json', tableName: 'quiz' },
    { fileName: 'questions_fr.json', tableName: 'quizFR' },
    { fileName: 'questions_it.json', tableName: 'quizIT' },
    { fileName: 'questions_es.json', tableName: 'quizES' },
    { fileName: 'questions_hi.json', tableName: 'quizHI' },
    { fileName: 'questions_zh.json', tableName: 'quizZH' },
    { fileName: 'questions_nl.json', tableName: 'quizNL' },
    { fileName: 'questions_pl.json', tableName: 'quizPL' },
    { fileName: 'questions_jp.json', tableName: 'quizJP' },
    { fileName: 'questions_pt.json', tableName: 'quizPT' },
    { fileName: 'questions_ru.json', tableName: 'quizRU' },
  ];
  if (await fileCheck('questions.json')) {
    console.log('Base questions.json file exists. Proceeding to import all language files.');
    for (const file of files) {
      console.log(`Checking for file: ${file.fileName}`);
      if (await fileCheck(file.fileName)) {
        await importDataFromJSON(file.fileName, file.tableName);
      } else {
        console.log(`File ${file.fileName} does not exist. Skipping import for ${file.tableName}.`);
      }
    }
  }
}

export { importDataFromJSON, fileCheck, importAllLanguageToDB, importBaseToDB };
