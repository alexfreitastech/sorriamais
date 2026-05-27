const API_BASE = '/api';

let usuarioAtual = null;
let abaAtiva = 'pacientes';

let cachePacientes = [];
let cacheDentistas = [];


function formatarData(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  if (isNaN(d)) return valor;
  const dia   = String(d.getUTCDate()).padStart(2, '0');
  const mes   = String(d.getUTCMonth() + 1).padStart(2, '0');
  const ano   = d.getUTCFullYear();
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  if (isNaN(d)) return valor;
  const dia     = String(d.getDate()).padStart(2, '0');
  const mes     = String(d.getMonth() + 1).padStart(2, '0');
  const ano     = d.getFullYear();
  const hora    = String(d.getHours()).padStart(2, '0');
  const minutos = String(d.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${ano} às ${hora}:${minutos}`;
}

function paraDatetimeLocal(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  if (isNaN(d)) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getUTCMinutes())}`;
}

function paraFormatoPostgres(valor) {
  if (!valor) return '';
  return valor.replace('T', ' ') + ':00';
}

function aplicarMascaraCpf(v) {
  v = v.replace(/\D/g, '').substring(0, 11);
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  return v;
}

function aplicarMascaraTelefone(v) {
  v = v.replace(/\D/g, '');
  if (v.length > 0 && !v.startsWith('85')) v = '85' + v;
  v = v.substring(0, 11);
  v = v.replace(/^(\d{2})(\d)/g, '($1) $2');
  v = v.replace(/(\d{5})(\d)/, '$1-$2');
  return v;
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}


document.getElementById('pac-cpf').addEventListener('input', (e) => {
  e.target.value = aplicarMascaraCpf(e.target.value);
});

document.getElementById('pac-telefone').addEventListener('input', (e) => {
  e.target.value = aplicarMascaraTelefone(e.target.value);
});

document.getElementById('dent-cpf').addEventListener('input', (e) => {
  e.target.value = aplicarMascaraCpf(e.target.value);
});


function mostrarToast(mensagem, tipo = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${tipo}`;
  toast.innerHTML = `
    <span>${mensagem}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
  `;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}


document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const login = document.getElementById('login').value.trim();
  const senha = document.getElementById('senha').value;

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, senha })
    });

    const dados = await res.json();

    if (res.ok && dados.success) {
      usuarioAtual = dados.usuario;
      sessionStorage.setItem('usuarioClinica', JSON.stringify(usuarioAtual));
      mostrarToast(`Bem-vindo, ${usuarioAtual.login}!`);
      iniciarDashboard();
    } else {
      mostrarToast(dados.error || 'Usuário ou senha inválidos!', 'error');
    }
  } catch (err) {
    mostrarToast('Erro de conexão ao servidor!', 'error');
  }
});

function iniciarDashboard() {
  document.getElementById('login-container').classList.add('hidden');
  document.getElementById('dashboard-container').classList.remove('hidden');

  document.getElementById('user-badge-name').innerText = usuarioAtual.login;
  document.getElementById('user-badge-role').innerText = usuarioAtual.funcao === 'admin' ? 'Administrador' : 'Atendente';

  const botaoDentistas = document.getElementById('nav-btn-dentistas');
  if (usuarioAtual.funcao === 'atendente') {
    botaoDentistas.classList.add('hidden');
  } else {
    botaoDentistas.classList.remove('hidden');
  }

  trocarAba('pacientes');
}

function verificarSessao() {
  const salvo = sessionStorage.getItem('usuarioClinica');
  if (salvo) {
    usuarioAtual = JSON.parse(salvo);
    iniciarDashboard();
  } else {
    document.getElementById('login-container').classList.remove('hidden');
    document.getElementById('dashboard-container').classList.add('hidden');
  }
}

function logout() {
  sessionStorage.removeItem('usuarioClinica');
  usuarioAtual = null;
  document.getElementById('login').value = '';
  document.getElementById('senha').value = '';
  document.getElementById('login-container').classList.remove('hidden');
  document.getElementById('dashboard-container').classList.add('hidden');
  mostrarToast('Sessão encerrada com sucesso!');
}


function trocarAba(aba) {
  abaAtiva = aba;
  const abas = ['pacientes', 'dentistas', 'consultas'];

  abas.forEach(a => {
    document.getElementById(`section-${a}`).classList.toggle('hidden', a !== aba);
    document.getElementById(`nav-btn-${a}`).classList.toggle('active', a === aba);
  });

  carregarTabela(aba);
}

async function carregarTabela(modulo) {
  if (!usuarioAtual) return;

  const cabecalhos = {
    'Content-Type': 'application/json',
    'x-user-role': usuarioAtual.funcao
  };

  try {
    const res = await fetch(`${API_BASE}/${modulo}`, { headers: cabecalhos });

    if (res.status === 403) {
      mostrarToast('Acesso negado para este módulo!', 'error');
      return;
    }

    const dados = await res.json();

    if (modulo === 'pacientes') {
      cachePacientes = dados;
      renderizarTabelaPacientes(dados);
    } else if (modulo === 'dentistas') {
      cacheDentistas = dados;
      renderizarTabelaDentistas(dados);
    } else if (modulo === 'consultas') {
      renderizarTabelaConsultas(dados);
    }
  } catch (err) {
    mostrarToast(`Erro ao carregar dados de ${modulo}!`, 'error');
  }
}


function renderizarTabelaPacientes(linhas) {
  const tbody = document.getElementById('tbody-pacientes');
  tbody.innerHTML = '';

  if (linhas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;">Nenhum paciente cadastrado.</td></tr>`;
    return;
  }

  linhas.forEach(p => {
    const tr = document.createElement('tr');
    tr.id = `row-paciente-${p.id}`;
    tr.innerHTML = `
      <td>${p.id}</td>
      <td style="font-weight:600;">${p.nome}</td>
      <td>${p.cpf}</td>
      <td>${p.sexo}</td>
      <td>${formatarData(p.nascimento)}</td>
      <td>${p.telefone}</td>
      <td>
        <button class="btn-edit" onclick="editarRegistro('paciente', ${p.id})">Editar</button>
        <button class="btn-delete" onclick="excluirRegistro('paciente', ${p.id})">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderizarTabelaDentistas(linhas) {
  const tbody = document.getElementById('tbody-dentistas');
  tbody.innerHTML = '';

  if (linhas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">Nenhum dentista cadastrado.</td></tr>`;
    return;
  }

  linhas.forEach(d => {
    const tr = document.createElement('tr');
    tr.id = `row-dentista-${d.id}`;
    tr.innerHTML = `
      <td>${d.id}</td>
      <td style="font-weight:600;">${d.nome}</td>
      <td>${d.cro}</td>
      <td style="color:rgb(74,144,226); font-weight:500;">${d.especialidade}</td>
      <td>${d.cpf}</td>
      <td>${d.sexo}</td>
      <td>${formatarData(d.nascimento)}</td>
      <td>
        <button class="btn-edit" onclick="editarRegistro('dentista', ${d.id})">Editar</button>
        <button class="btn-delete" onclick="excluirRegistro('dentista', ${d.id})">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderizarTabelaConsultas(linhas) {
  const tbody = document.getElementById('tbody-consultas');
  tbody.innerHTML = '';

  if (linhas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;">Nenhuma consulta registrada.</td></tr>`;
    return;
  }

  linhas.forEach(c => {
    const classeStatus = c.status === 'Agendada'
      ? 'status-agendada'
      : c.status === 'Concluída'
        ? 'status-concluida'
        : 'status-cancelada';

    const tr = document.createElement('tr');
    tr.id = `row-consulta-${c.id}`;
    tr.innerHTML = `
      <td>${c.id}</td>
      <td style="font-weight:600;">${c.paciente_nome || 'ID ' + c.paciente_id}</td>
      <td>${c.dentista_nome || 'Dr(a). ID ' + c.dentista_id}</td>
      <td>${formatarDataHora(c.data_hora)}</td>
      <td>${c.procedimento}</td>
      <td><span class="badge-status ${classeStatus}">${c.status}</span></td>
      <td>
        <button class="btn-edit" onclick="editarRegistro('consulta', ${c.id})">Editar</button>
        <button class="btn-delete" onclick="excluirRegistro('consulta', ${c.id})">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}


async function carregarDropdowns(modulo) {
  const cabecalhos = {
    'Content-Type': 'application/json',
    'x-user-role': usuarioAtual.funcao
  };

  try {
    const res = await fetch(`${API_BASE}/${modulo}`, { headers: cabecalhos });
    const dados = await res.json();

    if (modulo === 'pacientes') {
      cachePacientes = dados;
      preencherSelect('cons-paciente', dados, 'Selecione um paciente...');
    } else if (modulo === 'dentistas') {
      cacheDentistas = dados;
      preencherSelect('cons-dentista', dados, 'Selecione um dentista...');
    }
  } catch (err) {
    usarCacheNoDropdown(modulo);
  }
}

function preencherSelect(idSelect, lista, placeholder) {
  const select = document.getElementById(idSelect);
  const ordenada = [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  select.innerHTML = `<option value="">${placeholder}</option>`;
  ordenada.forEach(item => {
    select.innerHTML += `<option value="${item.id}">${item.nome}</option>`;
  });
}

function usarCacheNoDropdown(modulo) {
  if (modulo === 'pacientes') {
    preencherSelect('cons-paciente', cachePacientes, 'Selecione um paciente...');
  } else if (modulo === 'dentistas') {
    preencherSelect('cons-dentista', cacheDentistas, 'Selecione um dentista...');
  }
}


async function abrirModal(modulo, idEdicao = null) {
  const form = document.getElementById(`form-${modulo}`);
  form.reset();
  document.getElementById(`${modulo}-id`).value = idEdicao || '';
  document.getElementById(`modal-${modulo}-title`).innerText = idEdicao
    ? `Editar ${capitalizar(modulo)}`
    : `Novo ${capitalizar(modulo)}`;

  if (modulo === 'consulta') {
    await Promise.all([
      carregarDropdowns('pacientes'),
      carregarDropdowns('dentistas')
    ]);
  }

  document.getElementById(`modal-${modulo}`).classList.remove('hidden');
}

function fecharModal(modulo) {
  document.getElementById(`modal-${modulo}`).classList.add('hidden');
}

function openModal(modulo, idEdicao = null) {
  return abrirModal(modulo, idEdicao);
}

function closeModal(modulo) {
  fecharModal(modulo);
}


document.getElementById('form-paciente').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('paciente-id').value;
  const payload = {
    nome:       document.getElementById('pac-nome').value.trim(),
    cpf:        document.getElementById('pac-cpf').value.trim(),
    sexo:       document.getElementById('pac-sexo').value,
    nascimento: document.getElementById('pac-nascimento').value,
    telefone:   document.getElementById('pac-telefone').value.trim()
  };
  if (id) payload.id = parseInt(id);

  await enviarFormulario('pacientes', id ? 'PUT' : 'POST', payload, 'paciente');
});

document.getElementById('form-dentista').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('dentista-id').value;
  const payload = {
    nome:         document.getElementById('dent-nome').value.trim(),
    nascimento:   document.getElementById('dent-nascimento').value,
    cpf:          document.getElementById('dent-cpf').value.trim(),
    sexo:         document.getElementById('dent-sexo').value,
    cro:          document.getElementById('dent-cro').value.trim(),
    especialidade: document.getElementById('dent-especialidade').value
  };
  if (id) payload.id = parseInt(id);

  await enviarFormulario('dentistas', id ? 'PUT' : 'POST', payload, 'dentista');
});

document.getElementById('form-consulta').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('consulta-id').value;
  const payload = {
    paciente_id:  parseInt(document.getElementById('cons-paciente').value),
    dentista_id:  parseInt(document.getElementById('cons-dentista').value),
    data_hora:    paraFormatoPostgres(document.getElementById('cons-data').value),
    procedimento: document.getElementById('cons-procedimento').value,
    status:       document.getElementById('cons-status').value
  };
  if (id) payload.id = parseInt(id);

  await enviarFormulario('consultas', id ? 'PUT' : 'POST', payload, 'consulta');
});

async function enviarFormulario(endpoint, metodo, payload, modulo) {
  try {
    const res = await fetch(`${API_BASE}/${endpoint}`, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': usuarioAtual.funcao
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const mensagens = {
        paciente:  metodo === 'PUT' ? 'Paciente atualizado com sucesso!'    : 'Paciente cadastrado com sucesso!',
        dentista:  metodo === 'PUT' ? 'Dentista atualizado com sucesso!'    : 'Dentista cadastrado com sucesso!',
        consulta:  metodo === 'PUT' ? 'Consulta reprogramada com sucesso!'  : 'Consulta agendada com sucesso!'
      };
      mostrarToast(mensagens[modulo]);
      fecharModal(modulo);
      carregarTabela(`${modulo}s`);
    } else {
      const erro = await res.json();
      mostrarToast(erro.error || 'Erro ao realizar operação.', 'error');
    }
  } catch (err) {
    mostrarToast('Falha na comunicação com o servidor.', 'error');
  }
}


async function editarRegistro(modulo, id) {
  if (modulo === 'dentista' && usuarioAtual.funcao !== 'admin') {
    mostrarToast('Acesso negado: apenas administradores podem gerenciar dentistas!', 'error');
    return;
  }

  await abrirModal(modulo, id);

  if (modulo === 'paciente') {
    const p = cachePacientes.find(item => item.id === id);
    if (p) {
      document.getElementById('pac-nome').value      = p.nome;
      document.getElementById('pac-cpf').value       = p.cpf;
      document.getElementById('pac-sexo').value      = p.sexo;
      document.getElementById('pac-nascimento').value = p.nascimento.substring(0, 10);
      document.getElementById('pac-telefone').value  = p.telefone;
    }
  } else if (modulo === 'dentista') {
    const d = cacheDentistas.find(item => item.id === id);
    if (d) {
      document.getElementById('dent-nome').value         = d.nome;
      document.getElementById('dent-nascimento').value   = d.nascimento.substring(0, 10);
      document.getElementById('dent-cpf').value          = d.cpf;
      document.getElementById('dent-sexo').value         = d.sexo;
      document.getElementById('dent-cro').value          = d.cro;
      document.getElementById('dent-especialidade').value = d.especialidade;
    }
  } else if (modulo === 'consulta') {
    try {
      const res = await fetch(`${API_BASE}/consultas`, {
        headers: { 'x-user-role': usuarioAtual.funcao }
      });
      const dados = await res.json();
      const c = dados.find(item => item.id === id);
      if (c) {
        document.getElementById('cons-paciente').value   = c.paciente_id;
        document.getElementById('cons-dentista').value   = c.dentista_id;
        document.getElementById('cons-data').value       = paraDatetimeLocal(c.data_hora);
        document.getElementById('cons-procedimento').value = c.procedimento;
        document.getElementById('cons-status').value     = c.status;
      }
    } catch (err) {
      mostrarToast('Falha ao preencher dados da consulta.', 'error');
    }
  }
}

async function excluirRegistro(modulo, id) {
  if (modulo === 'dentista' && usuarioAtual.funcao !== 'admin') {
    mostrarToast('Acesso negado: apenas administradores podem excluir dentistas!', 'error');
    return;
  }

  if (!confirm(`Deseja realmente excluir este registro de ${modulo}?`)) return;

  try {
    const res = await fetch(`${API_BASE}/${modulo}s?id=${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': usuarioAtual.funcao
      }
    });

    if (res.ok) {
      mostrarToast(`${capitalizar(modulo)} removido com sucesso!`);
      carregarTabela(`${modulo}s`);
    } else {
      const erro = await res.json();
      mostrarToast(erro.error || 'Erro ao excluir registro.', 'error');
    }
  } catch (err) {
    mostrarToast('Erro de comunicação ao tentar excluir.', 'error');
  }
}


window.addEventListener('DOMContentLoaded', verificarSessao);