import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: 'sorriamais'
});

pool.connect()
  .then(() => console.log('Conectado ao PostgreSQL :)'))
  .catch(err => console.error('Erro ao conectar:', err.message));

export default {
  query: (text, params) => pool.query(text, params)
};