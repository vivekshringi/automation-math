import dotenv from 'dotenv';
const env = dotenv.config();

import mysql from 'mysql2/promise';

const getEnv = (key: string, fallback = ''): string => process.env[key] || env.parsed?.[key] || fallback;

const baseConfig = {
  user: getEnv('DB_USER'),
  password: getEnv('DB_PASSWORD'),
  database: getEnv('DB_NAME'),
  waitForConnections: true,
  connectionLimit: Number(getEnv('CONNECTION_LIMIT', '10')),
  queueLimit: 0,
};

const dbConnectionName = getEnv('DB_CONNECTION_NAME');

const poolConfig = dbConnectionName
  ? {
      ...baseConfig,
      socketPath: `/cloudsql/${dbConnectionName}`,
    }
  : {
      ...baseConfig,
      host: getEnv('DB_HOST'),
      port: Number(getEnv('DB_PORT')),
    };

const pool = mysql.createPool(poolConfig);
export default pool;
