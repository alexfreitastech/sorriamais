import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));


app.post('/api/login', async (req, res) => {
  const { login, senha } = req.body;
  const resultado = await db.query(
    'SELECT login, funcao FROM usuarios WHERE login = $1 AND senha = $2',
    [login, senha]
  );
  if (resultado.rows.length > 0) {
    res.json({ success: true, usuario: resultado.rows[0] });
  } else {
    res.status(401).json({ success: false, error: 'Usuário ou senha inválidos!' });
  }
});


app.get('/api/pacientes', async (req, res) => {
  const resultado = await db.query('SELECT * FROM pacientes ORDER BY id DESC');
  res.json(resultado.rows);
});

app.post('/api/pacientes', async (req, res) => {
  const { nome, cpf, sexo, nascimento, telefone } = req.body;
  const resultado = await db.query(
    'INSERT INTO pacientes (nome, cpf, sexo, nascimento, telefone) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [nome, cpf, sexo, nascimento, telefone]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.put('/api/pacientes', async (req, res) => {
  const { id, nome, cpf, sexo, nascimento, telefone } = req.body;
  const resultado = await db.query(
    'UPDATE pacientes SET nome=$1, cpf=$2, sexo=$3, nascimento=$4, telefone=$5 WHERE id=$6 RETURNING *',
    [nome, cpf, sexo, nascimento, telefone, id]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.delete('/api/pacientes', async (req, res) => {
  const { id } = req.query;
  await db.query('DELETE FROM pacientes WHERE id = $1', [id]);
  res.json({ success: true });
});


app.get('/api/dentistas', async (req, res) => {
  const resultado = await db.query('SELECT * FROM dentistas ORDER BY id DESC');
  res.json(resultado.rows);
});

app.post('/api/dentistas', async (req, res) => {
  const { nome, nascimento, cpf, sexo, cro, especialidade } = req.body;
  const resultado = await db.query(
    'INSERT INTO dentistas (nome, nascimento, cpf, sexo, cro, especialidade) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [nome, nascimento, cpf, sexo, cro, especialidade]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.put('/api/dentistas', async (req, res) => {
  const { id, nome, nascimento, cpf, sexo, cro, especialidade } = req.body;
  const resultado = await db.query(
    'UPDATE dentistas SET nome=$1, nascimento=$2, cpf=$3, sexo=$4, cro=$5, especialidade=$6 WHERE id=$7 RETURNING *',
    [nome, nascimento, cpf, sexo, cro, especialidade, id]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.delete('/api/dentistas', async (req, res) => {
  const { id } = req.query;
  await db.query('DELETE FROM dentistas WHERE id = $1', [id]);
  res.json({ success: true });
});


app.get('/api/consultas', async (req, res) => {
  const resultado = await db.query(`
    SELECT c.*, p.nome AS paciente_nome, d.nome AS dentista_nome
    FROM consultas c
    JOIN pacientes p ON c.paciente_id = p.id
    JOIN dentistas d ON c.dentista_id = d.id
    ORDER BY c.data_hora DESC
  `);
  res.json(resultado.rows);
});

app.post('/api/consultas', async (req, res) => {
  const { paciente_id, dentista_id, data_hora, procedimento, status } = req.body;
  const resultado = await db.query(
    'INSERT INTO consultas (paciente_id, dentista_id, data_hora, procedimento, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [paciente_id, dentista_id, data_hora, procedimento, status]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.put('/api/consultas', async (req, res) => {
  const { id, paciente_id, dentista_id, data_hora, procedimento, status } = req.body;
  const resultado = await db.query(
    'UPDATE consultas SET paciente_id=$1, dentista_id=$2, data_hora=$3, procedimento=$4, status=$5 WHERE id=$6 RETURNING *',
    [paciente_id, dentista_id, data_hora, procedimento, status, id]
  );
  res.json({ success: true, data: resultado.rows[0] });
});

app.delete('/api/consultas', async (req, res) => {
  const { id } = req.query;
  await db.query('DELETE FROM consultas WHERE id = $1', [id]);
  res.json({ success: true });
});


app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Servidor Sorria+ rodando em http://localhost:${PORT}`);
});