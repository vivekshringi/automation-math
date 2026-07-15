import type { PathLike } from 'node:fs';
import { readdir, readFile, writeFile } from 'fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function countFiles(directoryPath: PathLike) {
  try {
    const files = await readdir(directoryPath, { withFileTypes: true });
    // Filter out directories, keeping only files
    const fileCount = files.filter(item => item.isFile()).length;
    console.log(`Total files: ${fileCount}`);
    return fileCount;
  } catch (error) {
    console.error('Error reading directory:', error);
  }
}

async function readJsonValue(filePath: PathLike, keyToRead: string) {
  try {
    // 1. Read the file as a UTF-8 string
    const data = await readFile(filePath, 'utf8');
    // 2. Parse the string into a JavaScript object
    const jsonObject = JSON.parse(data);
    // 3. Return the requested value so callers can use it
    return jsonObject[keyToRead];
  } catch (error) {
    console.error('Error reading or parsing file:', error);
  }
}

async function readJSON(filePath: PathLike) {
  try {
    // 1. Read the file as a UTF-8 string
    const data = await readFile(filePath, 'utf8');
    // 2. Parse the string into a JavaScript object
    const jsonObject = JSON.parse(data);
    console.log(`Successfully read and parsed JSON from ${filePath}`);
    // 3. Return the requested value so callers can use it
    return jsonObject;
  } catch (error) {
    console.error('Error reading or parsing file:', error);
  }
}

async function readArrayJSON(filePath: PathLike, keyToRead: string) {
  try {
    // 1. Read the file as a UTF-8 string
    const data = await readFile(filePath, 'utf8');
    // 2. Parse the string into a JavaScript object
    const jsonObject = JSON.parse(data);
    // 3. Return the requested value so callers can use it
    if (!Array.isArray(jsonObject)) {
      console.error('The JSON data is not an array.');
      return;
    }
    console.log(`The JSON data is an array with ${jsonObject.length} items.`);
    jsonObject.forEach((item, index) => {
      console.log(`Item ${index}:`, item[keyToRead]);
    });
    return jsonObject.map((item: any) => item[keyToRead]);
  } catch (error) {
    console.error('Error reading or parsing file:', error);
  }
}

async function updateJsonValue(filePath: PathLike, keyToUpdate: string, newValue: string) {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  let resolvedPath: PathLike = filePath;
  if (typeof filePath === 'string') {
    resolvedPath = path.resolve(__dirname, filePath);
  }

  try {
    // 1. Read and parse the existing file
    const data = await readFile(resolvedPath, 'utf8');
    const jsonArray = JSON.parse(data);
    // 2. Update the value
    jsonArray[keyToUpdate] = newValue;
    console.log(`Updated JSON:`, JSON.stringify(jsonArray, null, 2));
    // 3. Write the updated array back to the file
    console.log(`Writing updated JSON to ${resolvedPath}...`);
    await writeFile(resolvedPath, JSON.stringify(jsonArray, null, 2), 'utf8');
    console.log('JSON file updated successfully.');
  } catch (error) {
    console.error('Error updating JSON file:', error);
  }
}

async function updateJsonValueInArray(filePath: PathLike, searchId: number, keyToUpdate: string, newValue: string) {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  let resolvedPath: PathLike = filePath;
  if (typeof filePath === 'string') {
    resolvedPath = path.resolve(__dirname, filePath);
  }

  try {
    // 1. Read and parse the existing file
    const data = await readFile(resolvedPath, 'utf8');
    const jsonArray = JSON.parse(data);
    // console.log(`Read JSON array with ${jsonArray.length} items from ${resolvedPath}.`);
    // console.log(`Read JSON array content: ${JSON.stringify(jsonArray, null, 2)} from ${resolvedPath}.`);
    const targetIndex = jsonArray.findIndex((item) => {
      return item.id === searchId;
    });
    if (targetIndex === -1) {
      console.error(`Item with id ${searchId} not found.`);
      return;
    }
    // 2. Update the value
    jsonArray[targetIndex][keyToUpdate] = newValue;
    console.log(`Updated item with id ${searchId}:`, JSON.stringify(jsonArray[targetIndex], null, 2));
    // 3. Write the updated array back to the file
    console.log(`Writing updated JSON to ${resolvedPath}...`);
    await writeFile(resolvedPath, JSON.stringify(jsonArray, null, 2), 'utf8');
    console.log('JSON file updated successfully.');
  } catch (error) {
    console.error('Error updating JSON file:', error);
  }
}

async function writeJSONFile(filePath: PathLike, jsonContent: unknown): Promise<boolean> {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  let resolvedPath: PathLike = filePath;
  if (typeof filePath === 'string') {
    resolvedPath = path.resolve(__dirname, filePath);
  }

  try {
    const serialized = JSON.stringify(jsonContent, null, 2);
    await writeFile(resolvedPath, serialized, 'utf8');
    console.log(`JSON file written successfully at ${resolvedPath}`);
    return true;
  } catch (error) {
    console.error('Error writing JSON file:', error);
    return false;
  }
}

/**
 * Converts a local folder image into a Base64 string.
 * @param {string} fileName - The name of the file (e.g., 'photo.jpg')
 * @returns {Promise<string>} The Base64 string representation of the image
 */
async function localImageToBase64(filePath: PathLike): Promise<string> {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const candidatePaths: PathLike[] = [];
  if (typeof filePath === 'string') {
    candidatePaths.push(path.resolve(__dirname, filePath));
    candidatePaths.push(path.resolve(__dirname, '../screenshots', filePath));
  } else {
    candidatePaths.push(filePath);
  }

  let lastError: unknown;
  for (const candidate of candidatePaths) {
    try {
      const fileBuffer = await readFile(candidate, { encoding: 'base64' });
      return fileBuffer;
    } catch (error) {
      lastError = error;
    }
  }

  console.error(`Failed to convert file "${filePath}":`, lastError);
  throw lastError;
}

async function fileCheck(fileName: string, directory: string = '../screenshots') {
  const fullPath = path.join(directory, fileName);
  console.log(`[File Check] Checking if file exists: ${fullPath}`);
  try {
    await readFile(fullPath);
    console.log(`[File Check] File exists: ${fileName}`);
    return true;
  } catch {
    return false;
  }
}

export {
  countFiles,
  readJsonValue,
  readJSON,
  readArrayJSON,
  updateJsonValue,
  localImageToBase64,
  updateJsonValueInArray,
  writeJSONFile,
  fileCheck,
};
