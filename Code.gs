/**
 * ===================================================================
 * EJC Betânia — Painel do Tempo — BACKEND (Google Apps Script)  · v3
 * ===================================================================
 * Lê e grava direto na planilha do roteiro do EJC Betânia (banco oficial).
 *
 * INSTALAÇÃO:
 *  1. Planilha do roteiro > Extensões > Apps Script.
 *  2. Cole este arquivo como "Code.gs" e o outro como "index.html".
 *  3. SENHA DE EDIÇÃO: em Configurações do projeto (engrenagem) >
 *     Propriedades do script > Adicionar propriedade:
 *        Propriedade: SENHA_EDITOR     Valor: (a senha que quiser)
 *     Se não criar a propriedade, vale a senha de EDIT_PASSWORD abaixo.
 *  4. Implantar > Gerenciar implantações > (lápis) > Nova versão.
 *     - Executar como: Eu  · Quem pode acessar: Qualquer pessoa
 *
 * v4.0 — APP PRÓPRIO (sem a faixa do Google no topo): a tela agora fica
 *  no GitHub Pages (index.html + manifest.json + sw.js + icone.png) e
 *  conversa com este script pela internet (doPost, mais abaixo). Este
 *  arquivo vira só o "motor": planilha, regras e alarmes.
 *  IMPORTANTE: a implantação precisa estar como "Executar como: Eu" e
 *  "Quem pode acessar: Qualquer pessoa". O link /exec vai no index.html.
 *  O painel antigo (link /exec aberto direto) continua funcionando.
 *
 * v3.6 — ALARME NO CELULAR BLOQUEADO (app ntfy): cada chamado médico
 *  também vai como notificação para o app gratuito "ntfy" (Android e
 *  iPhone), que toca mesmo com a tela bloqueada. A Equipe Médica e a
 *  Coordenação instalam o ntfy e se inscrevem no tópico mostrado em
 *  Configurações > "Alarme com o celular bloqueado". Vai só o local, a
 *  urgência e quem chamou — nunca o que a pessoa tem. O nome do tópico é
 *  criado sozinho (longo e aleatório) e fica nas Propriedades do script
 *  (NTFY_CONFIG). Se vazar, a coordenação troca pelo próprio app.
 *  Na primeira vez, o Google pede autorização para "conectar a um serviço
 *  externo": é o envio para o ntfy.sh.
 *
 * v3.5 — VISUAL NOVO + LOCAIS DO CHAMADO MÉDICO: a coordenação edita os
 *  locais que aparecem no chamado (nome, ícone e ordem) pelo próprio app,
 *  em Médico > Onde a pessoa está? > "Editar locais". Ficam guardados nas
 *  Propriedades do script (LOCAIS_MEDICO) e valem para todos os celulares.
 *  Só editores ou quem está na Coordenação/Dirigente pelo cadastro podem
 *  salvar.
 *
 * v3.4 — VIGÍLIA (aba "Vigília"): escala de visitas das equipes à capela.
 *  Diferente do roteiro, o horário NÃO anda: cada faixa tem horário fixo
 *  e quem se mexe são as equipes (chegou, saiu, não veio, trocou de
 *  horário, outra equipe cobriu). Só a Equipe de Vigília (pelo cadastro)
 *  e editores registram. A aba é criada sozinha na primeira vez, já com
 *  a escala padrão — depois é só editar na planilha. Colunas:
 *  Data · Dia · Início · Fim · Equipe · Tipo (Equipe/Momento/Vago) ·
 *  Status · Chegou · Saiu · Registrado por · Observação · Última Edição ·
 *  Escala original (quem estava escalado antes de qualquer troca).
 *
 * v3.3 — WHATSAPP + ATENDIMENTO: o cadastro ganhou a coluna "WhatsApp".
 *  Num chamado médico, quem chamou e quem foi atender veem o telefone um
 *  do outro (WhatsApp e ligar) e um chat só dos dois lados. Telefones e
 *  chat do atendimento ficam no CacheService e são apagados ao encerrar.
 *  Só recebe esses dados: quem abriu o chamado (chave guardada no
 *  aparelho), a Equipe Médica/Coordenação pelo cadastro, ou editores.
 *
 * v3.2 — O QUE ACONTECEU NO CHAMADO MÉDICO: quem chama marca a situação
 *  (convulsão, desmaio…). Ela vai SÓ para a equipe médica e fica no
 *  CacheService (some ao encerrar, ou em no máximo 6h) — nunca na planilha.
 *  As orientações em áudio ficam no próprio celular (index.html).
 *
 * v3.1 — CADASTRO DE EQUIPISTAS (aba "Cadastro"): quem entra no painel
 *  digita o nome e a equipe já vem do cadastro. A coordenação mantém a
 *  lista pela tela "Cadastro de equipistas" (editores) ou direto na aba.
 *  Colunas: ID (automático) · Nome · Equipe · Coordena a equipe (Sim) ·
 *  Atualizado em. Se a coordenação trocar a equipe de alguém, o celular
 *  da pessoa atualiza sozinho.
 *
 * O QUE MUDOU NA v3:
 *  - NOVO: chamado da Equipe Médica (aba "Chamados Médicos").
 *  - Desfazer agora é de cada editor (antes um editor podia desfazer a
 *    ação de outro) e recusa se a atividade foi mexida depois.
 *  - Iniciar/concluir recusa se outra pessoa já fez a mesma coisa.
 *  - Iniciar pode concluir a atividade anterior no mesmo horário.
 *  - Horários lidos como texto exibido (evita minutos "fantasmas" do
 *    fuso de 1899 que o Sheets usa para células só de hora).
 *  - Limite de tentativas de senha por aparelho (antes: um curioso
 *    errando a senha travava todos os editores).
 *  - Senha pode ficar nas Propriedades do script (fora do código).
 *  - Removido o PWA (manifest/service worker não funcionavam na moldura
 *    do Google; o app instalado é a casca do GitHub).
 * ===================================================================
 */

// ------------------------------------------------------------------
// CONFIGURAÇÃO
// ------------------------------------------------------------------
var EDIT_PASSWORD = 'betania26';   // só vale se a propriedade SENHA_EDITOR não existir
var SHEET_ID = '';                 // vazio = planilha onde o script está

var ABA_ROTEIRO = 'Roteiro';
var ABA_CHAT = 'Chat';
var ABA_ACESSOS = 'Acessos';
var ABA_CHAMADOS = 'Chamados Médicos';
var ABA_CADASTRO = 'Cadastro';
var COLUNAS_CADASTRO = ['ID', 'Nome', 'Equipe', 'Coordena a equipe', 'Atualizado em', 'WhatsApp'];
var CACHE_CAD = 'CADASTRO_V1';
var CACHE_CAD_SEG = 120;

// MODO TREINO: cópia do Roteiro, mural e chamados separados.
var ABA_TREINO = 'Treino (simulação)';
var ABA_CHAT_TREINO = 'Chat (treino)';
var ABA_CHAMADOS_TREINO = 'Chamados (treino)';
var PROP_TREINO = 'TREINO_CONFIG';

// VIGÍLIA
var ABA_VIGILIA = 'Vigília';
var ABA_VIGILIA_TREINO = 'Vigília (treino)';
var COLUNAS_VIGILIA = ['Data', 'Dia', 'Início', 'Fim', 'Equipe', 'Tipo', 'Status', 'Chegou', 'Saiu',
  'Registrado por', 'Observação', 'Última Edição', 'Escala original'];
var VIG_STATUS = ['', 'Presente', 'Saiu', 'Não veio'];
var VIG_TIPOS = ['Equipe', 'Momento', 'Vago'];
// Escala padrão (roteiro de visitação da vigília). Só é usada para criar a
// aba na primeira vez; depois vale o que estiver na planilha.
// [dia, início, fim, equipe ou nome do momento, tipo, observação]
var ESCALA_VIGILIA_PADRAO = [
  ['Sexta-feira', '18:00', '18:30', 'Abertura da Vigília — todas as equipes de trabalho', 'Momento', ''],
  ['Sábado', '06:00', '06:30', 'Abertura da Vigília', 'Momento', ''],
  ['Sábado', '06:30', '07:00', 'Vigília', 'Equipe', ''],
  ['Sábado', '07:00', '07:30', 'Círculos', 'Equipe', ''],
  ['Sábado', '07:30', '08:00', 'Padrinhos', 'Equipe', ''],
  ['Sábado', '08:00', '08:30', 'Infraestrutura', 'Equipe', ''],
  ['Sábado', '08:30', '09:00', 'Ordem e Limpeza', 'Equipe', ''],
  ['Sábado', '09:00', '09:30', '', 'Vago', ''],
  ['Sábado', '09:30', '10:00', 'Bandinha', 'Equipe', ''],
  ['Sábado', '10:00', '10:30', 'Sociodrama', 'Equipe', ''],
  ['Sábado', '10:30', '11:00', 'Finanças / Coordenação Geral / Dirigente', 'Equipe', ''],
  ['Sábado', '11:00', '11:30', 'Espiritualidade', 'Equipe', ''],
  ['Sábado', '11:30', '12:00', 'Sala', 'Equipe', ''],
  ['Sábado', '12:00', '13:00', 'Ofício da Imaculada Conceição', 'Momento', ''],
  ['Sábado', '13:00', '13:30', '', 'Vago', ''],
  ['Sábado', '13:30', '14:00', 'Padrinhos', 'Equipe', ''],
  ['Sábado', '14:00', '14:30', 'Sabor da Partilha / Boas-Vindas', 'Equipe', ''],
  ['Sábado', '14:30', '15:00', 'Cozinha', 'Equipe', ''],
  ['Sábado', '15:00', '15:30', 'Terço da Divina Misericórdia', 'Momento', ''],
  ['Sábado', '15:30', '16:00', 'Secretaria', 'Equipe', ''],
  ['Sábado', '16:00', '16:30', 'Correios / Minimercado', 'Equipe', ''],
  ['Sábado', '16:30', '17:00', 'Coordenação Geral / Dirigente / Finanças', 'Equipe', ''],
  ['Sábado', '17:00', '17:30', '', 'Vago', ''],
  ['Sábado', '17:30', '18:00', 'Espiritualidade', 'Equipe', 'Preparação para o deserto dos encontristas'],
  ['Sábado', '18:00', '18:45', 'Vigília', 'Equipe', 'Preparação para o deserto dos padrinhos'],
  ['Sábado', '18:45', '19:45', 'Deserto dos encontristas (Quadra)', 'Momento', ''],
  ['Sábado', '18:50', '20:20', 'Deserto dos padrinhos (Auditório)', 'Momento', ''],
  ['Sábado', '20:20', '21:00', 'Deserto das equipes de trabalho (Auditório)', 'Momento', ''],
  ['Sábado', '21:00', '21:30', 'Encerramento da Vigília — todas as equipes', 'Momento', ''],
  ['Domingo', '06:30', '07:00', 'Abertura da Vigília', 'Momento', ''],
  ['Domingo', '07:00', '07:40', 'Vigília', 'Equipe', ''],
  ['Domingo', '07:40', '08:30', 'Espiritualidade', 'Equipe', 'Adoração ao Santíssimo na capela'],
  ['Domingo', '08:30', '09:00', 'Correios / Dirigente / Finanças', 'Equipe', ''],
  ['Domingo', '09:00', '09:30', 'Bandinha / Círculos', 'Equipe', ''],
  ['Domingo', '09:30', '10:00', 'Infraestrutura', 'Equipe', ''],
  ['Domingo', '10:00', '10:30', 'Espiritualidade', 'Equipe', ''],
  ['Domingo', '10:30', '11:00', 'Secretaria / Sala', 'Equipe', ''],
  ['Domingo', '11:00', '11:30', '', 'Vago', ''],
  ['Domingo', '11:30', '12:00', 'Sociodrama', 'Equipe', ''],
  ['Domingo', '12:00', '12:30', 'Terço de Nossa Senhora', 'Momento', ''],
  ['Domingo', '12:30', '13:00', 'Ordem e Limpeza', 'Equipe', ''],
  ['Domingo', '13:00', '13:30', '', 'Vago', ''],
  ['Domingo', '13:30', '14:00', 'Sabor da Partilha / Boas-Vindas', 'Equipe', ''],
  ['Domingo', '14:00', '14:30', 'Cozinha', 'Equipe', ''],
  ['Domingo', '14:30', '15:00', 'Padrinhos', 'Equipe', ''],
  ['Domingo', '16:10', '16:30', 'Encerramento da Vigília', 'Momento', '']
];

// LOCAIS DO CHAMADO MÉDICO (editáveis pelo app). "Outro" sempre aparece no fim.
var PROP_LOCAIS = 'LOCAIS_MEDICO';
var ICONES_LOCAL = ['candle', 'users', 'fork', 'bed', 'bath', 'sun', 'palco', 'porta', 'carro', 'igreja', 'bola', 'pin'];
var LOCAIS_PADRAO = [
  { n: 'Capela', i: 'candle' }, { n: 'Salão', i: 'users' }, { n: 'Refeitório', i: 'fork' },
  { n: 'Quartos', i: 'bed' }, { n: 'Banheiros', i: 'bath' }, { n: 'Área externa', i: 'sun' }
];

// ALARME PELO APP NTFY
var NTFY_SERVIDOR = 'https://ntfy.sh';
var PROP_NTFY = 'NTFY_CONFIG';

var SESSAO_EDITOR_SEGUNDOS = 6 * 60 * 60;   // 6h (máximo do CacheService)
var TIMEZONE_REAL = 'America/Recife';       // GMT-3, sem horário de verão

var COLUNAS_ROTEIRO = [
  'Data', 'Dia da Semana', 'Horário Previsto', 'Duração (min)',
  'Término Previsto', 'Atividade', 'Equipe Responsável', 'Status',
  'Horário Real de Início', 'Atraso (min)', 'Observações',
  'Horário Real de Término', 'Atualizado por', 'Última Edição'
];
var COLUNAS_HORA = ['Horário Previsto', 'Término Previsto', 'Horário Real de Início', 'Horário Real de Término'];

// Chamados: só local, hora e quem atendeu. NUNCA o que a pessoa tem.
var COLUNAS_CHAMADOS = ['ID', 'Aberto em', 'Aberto (ms)', 'Local', 'Urgência', 'Quem chamou',
  'Status', 'Atendido por', 'Respondido (ms)', 'Encerrado (ms)', 'Encerrado por', 'Chave'];

var STATUS_NAO_INICIADO = 'Não iniciado';
var STATUS_ANDAMENTO = 'Em andamento';
var STATUS_CONCLUIDO = 'Concluído';

var CH_ABERTO = 'Aberto', CH_CAMINHO = 'A caminho', CH_ENCERRADO = 'Encerrado', CH_CANCELADO = 'Cancelado';

var MAX_COLUNAS_ROTEIRO = 30;
var MAX_LINHAS_ROTEIRO = 500;

var PROP_AVISO_TEXTO = 'AVISO_TEXTO';
var PROP_AVISO_AUTOR = 'AVISO_AUTOR';
var PROP_AVISO_TIMESTAMP = 'AVISO_TIMESTAMP';

// Chaves de CacheService
var CACHE_BASE = 'ESTADO_BASE_V3';
var CACHE_BASE_SEG = 4;
var CACHE_VIEWERS = 'VIEWERS_V2';
var VIEWER_TIMEOUT_MS = 25000;
var CACHE_UNDO = 'ULTIMA_ACAO_V3';
var UNDO_TTL_SEG = 120;
var MAX_FALHAS_POR_APARELHO = 8;     // por 5 minutos
var MAX_FALHAS_GERAL = 120;          // trava geral só contra força bruta

// ------------------------------------------------------------------
// ENTRADA DO APP
// ------------------------------------------------------------------
function doGet(e) {
  if (e && e.parameter && e.parameter.ping) return respJson_({ ok: true, r: 'Painel do Tempo no ar' });
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('EJC Betânia — Painel do Tempo')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ------------------------------------------------------------------
// API PARA O APP (GitHub Pages)
// ------------------------------------------------------------------
// O app manda { fn, args, site } e recebe { ok, r } ou { ok:false, erro }.
// Só as funções desta lista podem ser chamadas — as mesmas que o painel
// já usava pelo google.script.run.
function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var API = {
      getState: getState, checkPassword: checkPassword, desfazerUltimaAcao: desfazerUltimaAcao,
      iniciarAtividade: iniciarAtividade, concluirAtividade: concluirAtividade, editarInicio: editarInicio,
      editarFim: editarFim, reabrirAtividade: reabrirAtividade, reiniciarDia: reiniciarDia,
      fixarAviso: fixarAviso, removerAviso: removerAviso, enviarMensagemChat: enviarMensagemChat,
      verChamados: verChamados, chamarMedico: chamarMedico, responderChamado: responderChamado,
      encerrarChamado: encerrarChamado, cancelarChamado: cancelarChamado, atendimento: atendimento,
      enviarMsgAtendimento: enviarMsgAtendimento, buscarCadastro: buscarCadastro, salvarMeuTelefone: salvarMeuTelefone,
      listarCadastro: listarCadastro, salvarPessoa: salvarPessoa, removerPessoa: removerPessoa,
      importarCadastro: importarCadastro, iniciarTreino: iniciarTreino, encerrarTreino: encerrarTreino,
      vigSalvar: vigSalvar, vigTrocar: vigTrocar, vigContatos: vigContatos, salvarLocais: salvarLocais,
      ntfyInfo: ntfyInfo, ntfyTestar: ntfyTestar, ntfySalvar: ntfySalvar
    };
    var fn = String(req.fn || '');
    if (!API.hasOwnProperty(fn)) throw new Error('Função não permitida: ' + fn);
    lembrarSite_(req.site);
    out = { ok: true, r: API[fn].apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, erro: String((err && err.message) || err) };
  }
  return respJson_(out);
}

function respJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Guarda o endereço do app (GitHub) para o toque na notificação do ntfy abrir o app.
function lembrarSite_(site) {
  site = String(site || '');
  if (!/^https:\/\/[^\s]+$/.test(site) || /script\.google/.test(site)) return;
  site = site.slice(0, 200);
  var cache = CacheService.getScriptCache();
  if (cache.get('SITE_APP') === site) return;
  cache.put('SITE_APP', site, 21600);
  try { PropertiesService.getScriptProperties().setProperty('SITE_APP', site); } catch (e) {}
}

// ------------------------------------------------------------------
// PLANILHA — helpers
// ------------------------------------------------------------------
function getSS_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Não foi possível localizar a planilha. Se o script não estiver ' +
      'dentro dela (Extensões > Apps Script), preencha SHEET_ID no topo do Code.gs.');
  }
  return ss;
}

function lerCabecalhosRoteiro_(sh) {
  return sh.getRange(1, 1, 1, MAX_COLUNAS_ROTEIRO).getValues()[0].map(function (h) {
    return String(h || '').trim();
  });
}

function ultimaLinhaComAtividade_(sh, colAtividade1based) {
  var total = Math.min(sh.getMaxRows(), MAX_LINHAS_ROTEIRO);
  if (total < 2) return 1;
  var valores = sh.getRange(2, colAtividade1based, total - 1, 1).getValues();
  for (var i = valores.length - 1; i >= 0; i--) {
    if (valores[i][0]) return i + 2;
  }
  return 1;
}

function headerIndex_(headers, nome) {
  var i = headers.indexOf(nome);
  if (i === -1) throw new Error('Coluna "' + nome + '" não encontrada na aba Roteiro.');
  return i;
}

function ensureSheets_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('ESTRUTURA_OK_V6') === '1') return;

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;
  try {
    var ss = getSS_();
    var roteiro = ss.getSheetByName(ABA_ROTEIRO);
    if (!roteiro) throw new Error('Aba "' + ABA_ROTEIRO + '" não encontrada nesta planilha.');
    var headers = lerCabecalhosRoteiro_(roteiro);
    var ultima = 0;
    for (var c = headers.length - 1; c >= 0; c--) { if (headers[c]) { ultima = c + 1; break; } }
    COLUNAS_ROTEIRO.forEach(function (nome) {
      if (headers.indexOf(nome) === -1) {
        ultima += 1;
        roteiro.getRange(1, ultima).setValue(nome);
        headers[ultima - 1] = nome;
      }
    });
    ['Última Edição', 'Atualizado por'].forEach(function (nome) {
      var idx = headers.indexOf(nome);
      if (idx !== -1) roteiro.getRange(2, idx + 1, MAX_LINHAS_ROTEIRO - 1, 1).setNumberFormat('@');
    });

    criarAbaSeNaoExistir_(ss, ABA_CHAT, function (sh) {
      sh.getRange(1, 1, 1, 3).setValues([['Timestamp', 'Nome', 'Mensagem']]);
      sh.setFrozenRows(1);
    });
    criarAbaSeNaoExistir_(ss, ABA_ACESSOS, function (sh) {
      sh.getRange(1, 1, 1, 3).setValues([['Timestamp', 'Nome', 'Aparelho']]);
      sh.setFrozenRows(1);
    });
    criarAbaSeNaoExistir_(ss, ABA_CHAMADOS, prepararAbaChamados_);
    criarAbaSeNaoExistir_(ss, ABA_CADASTRO, function (sh) {
      sh.getRange(1, 1, 1, COLUNAS_CADASTRO.length).setValues([COLUNAS_CADASTRO]).setFontWeight('bold');
      sh.setFrozenRows(1);
      sh.getRange(2, 1, 999, COLUNAS_CADASTRO.length).setNumberFormat('@');
      sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 170);
      sh.setTabColor('#0d6b4a');
    });
    // cadastros antigos: acrescenta a coluna WhatsApp (F)
    var cad = ss.getSheetByName(ABA_CADASTRO);
    if (cad && !String(cad.getRange(1, 6).getValue()).trim()) {
      cad.getRange(1, 6).setValue('WhatsApp').setFontWeight('bold');
      cad.getRange(2, 6, 999, 1).setNumberFormat('@');
      cad.setColumnWidth(6, 150);
    }
    if (!ss.getSheetByName(ABA_VIGILIA)) criarVigilia_(ss);
    cache.put('ESTRUTURA_OK_V6', '1', 1800);
  } finally {
    lock.releaseLock();
  }
}

function prepararAbaChamados_(sh) {
  sh.getRange(1, 1, 1, COLUNAS_CHAMADOS.length).setValues([COLUNAS_CHAMADOS]);
  sh.setFrozenRows(1);
  sh.getRange(2, 1, 999, COLUNAS_CHAMADOS.length).setNumberFormat('@');
  sh.getRange(2, 3, 999, 1).setNumberFormat('0');
  sh.getRange(2, 9, 999, 2).setNumberFormat('0');
  sh.setTabColor('#b3284a');
}

function criarAbaSeNaoExistir_(ss, nome, inicializar) {
  var sh = ss.getSheetByName(nome);
  if (sh) return sh;
  sh = ss.insertSheet(nome);
  try { inicializar(sh); } catch (err) { ss.deleteSheet(sh); throw err; }
  return sh;
}

function colLetra_(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

// Impede que texto digitado vire fórmula na planilha.
function semFormula_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// Grava como texto literal (o apóstrofo não aparece na célula).
function textoLiteral_(s) {
  s = String(s == null ? '' : s);
  return s ? "'" + s : '';
}

function comLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('OCUPADO: outra pessoa está salvando agora, tente de novo.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function validarLinha_(rowId) {
  rowId = Number(rowId);
  if (!(rowId >= 2 && rowId <= MAX_LINHAS_ROTEIRO && Math.floor(rowId) === rowId)) {
    throw new Error('Linha inválida.');
  }
  return rowId;
}

function validarHorario_(h) {
  h = String(h || '').trim();
  var m = h.match(/^(\d{1,2}):(\d{2})$/);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('Horário inválido: ' + h);
  return (m[1].length === 1 ? '0' : '') + m[1] + ':' + m[2];
}

// ------------------------------------------------------------------
// HORA / DATA
// ------------------------------------------------------------------
function agoraFormatado_() { return Utilities.formatDate(new Date(), TIMEZONE_REAL, 'dd/MM HH:mm:ss'); }
function ehData_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }

function paraHHMM_(valor, tz) {
  if (valor === '' || valor === null || valor === undefined) return '';
  if (ehData_(valor)) return Utilities.formatDate(valor, tz || getSS_().getSpreadsheetTimeZone(), 'HH:mm');
  var s = String(valor).trim();
  var m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? (m[1].length === 1 ? '0' + m[1] : m[1]) + ':' + m[2] : s;
}

function paraDataBR_(valor, tz) {
  if (valor === '' || valor === null || valor === undefined) return '';
  if (ehData_(valor)) return Utilities.formatDate(valor, tz || getSS_().getSpreadsheetTimeZone(), 'dd/MM/yyyy');
  return String(valor).trim();
}

function txt_(valor, tz) {
  if (valor === '' || valor === null || valor === undefined) return '';
  if (ehData_(valor)) return Utilities.formatDate(valor, tz || getSS_().getSpreadsheetTimeZone(), 'dd/MM HH:mm');
  return String(valor);
}

function paraMin_(hhmm) {
  if (!hhmm) return null;
  var p = String(hhmm).split(':');
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

function diffMin_(a, b) {
  var d = a - b;
  return ((d + 720) % 1440 + 1440) % 1440 - 720;
}

// ------------------------------------------------------------------
// AUTENTICAÇÃO DO EDITOR
// ------------------------------------------------------------------
function senhaEditor_() {
  return PropertiesService.getScriptProperties().getProperty('SENHA_EDITOR') || EDIT_PASSWORD;
}

function checkPassword(senha, viewerId) {
  var cache = CacheService.getScriptCache();
  var chaveAp = 'LOGIN_FALHAS_' + String(viewerId || 'sem-id').slice(0, 64);
  var falhasAp = Number(cache.get(chaveAp) || 0);
  var falhasGeral = Number(cache.get('LOGIN_FALHAS_GERAL') || 0);
  if (falhasAp >= MAX_FALHAS_POR_APARELHO || falhasGeral >= MAX_FALHAS_GERAL) return { ok: false, bloqueado: true };
  if (String(senha || '') !== senhaEditor_()) {
    cache.put(chaveAp, String(falhasAp + 1), 300);
    cache.put('LOGIN_FALHAS_GERAL', String(falhasGeral + 1), 300);
    return { ok: false };
  }
  cache.remove(chaveAp);
  var token = Utilities.getUuid();
  cache.put('editor_' + token, '1', SESSAO_EDITOR_SEGUNDOS);
  return { ok: true, token: token };
}

function tokenValido_(token) {
  if (!token) return false;
  return CacheService.getScriptCache().get('editor_' + token) === '1';
}

function exigirEditor_(token) {
  if (!tokenValido_(token)) throw new Error('SESSAO_EXPIRADA');
}

// ------------------------------------------------------------------
// ONLINE AGORA + REGISTRO DE ACESSOS
// ------------------------------------------------------------------
function registrarAcessoEContarOnline_(viewerId, nome) {
  if (!viewerId) return null;
  viewerId = String(viewerId).slice(0, 64);
  nome = String(nome || '').slice(0, 60);
  try {
    var cache = CacheService.getScriptCache();
    var raw = cache.get(CACHE_VIEWERS);
    var mapa = raw ? JSON.parse(raw) : {};
    var agora = Date.now();
    mapa[viewerId] = agora;
    Object.keys(mapa).forEach(function (k) { if (agora - mapa[k] > VIEWER_TIMEOUT_MS) delete mapa[k]; });
    cache.put(CACHE_VIEWERS, JSON.stringify(mapa), 120);

    var chave = 'visto_' + viewerId;
    var nomeVisto = cache.get(chave);
    if (nomeVisto === null || (nome && nomeVisto !== nome)) {
      cache.put(chave, nome, 21600);
      try {
        getSS_().getSheetByName(ABA_ACESSOS)
          .appendRow([new Date(), semFormula_(nome || '(sem nome)'), viewerId.slice(0, 8)]);
      } catch (e2) {}
    }
    return Object.keys(mapa).length;
  } catch (e) {
    return null;
  }
}

// ------------------------------------------------------------------
// DESFAZER (1 nível, 2 min, SEPARADO POR EDITOR)
// ------------------------------------------------------------------
var COLUNAS_SNAPSHOT_UNDO = [
  'Status', 'Horário Real de Início', 'Horário Real de Término',
  'Atraso (min)', 'Atualizado por', 'Última Edição'
];

function chaveUndo_(token, t) {
  if (t === undefined) t = lerTreino_();
  return CACHE_UNDO + sufixo_(t) + '_' + String(token || '').slice(0, 40);
}

function fotoLinha_(sh, headers, rowId) {
  var valores = {};
  COLUNAS_SNAPSHOT_UNDO.forEach(function (nome) {
    var idx = headers.indexOf(nome);
    if (idx !== -1) valores[nome] = sh.getRange(rowId, idx + 1).getDisplayValue();
  });
  return { rowId: rowId, valores: valores };
}

function getUndoInfo_(token, t) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get(chaveUndo_(token, t));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function desfazerUltimaAcao(token) {
  exigirEditor_(token);
  var info = getUndoInfo_(token);
  if (!info) throw new Error('CONFLITO: Não há nenhuma ação recente sua para desfazer.');
  comLock_(function () {
    var sh = abaAtiva_();
    var headers = lerCabecalhosRoteiro_(sh);
    var iEd = headerIndex_(headers, 'Última Edição');
    // Se alguém mexeu na linha depois da sua ação, não desfaz por cima.
    info.linhas.forEach(function (l) {
      if (sh.getRange(l.rowId, iEd + 1).getDisplayValue() !== info.carimbo) {
        throw new Error('CONFLITO: Outra pessoa alterou essa atividade depois. Corrija manualmente.');
      }
    });
    info.linhas.forEach(function (l) {
      Object.keys(l.valores).forEach(function (nome) {
        var idx = headers.indexOf(nome);
        if (idx === -1) return;
        var v = l.valores[nome];
        if (nome === 'Atualizado por' || nome === 'Última Edição') v = textoLiteral_(v);
        else if (nome === 'Atraso (min)') v = (v === '' || isNaN(Number(String(v).replace(',', '.'))) ? '' : Number(String(v).replace(',', '.')));
        sh.getRange(l.rowId, idx + 1).setValue(v);
      });
    });
    CacheService.getScriptCache().remove(chaveUndo_(token));
  });
  invalidarBase_();
  return getState(token);
}

// ------------------------------------------------------------------
// LEITURA (com cache curto compartilhado entre todos os aparelhos)
// ------------------------------------------------------------------
function invalidarBase_() {
  CacheService.getScriptCache().remove(CACHE_BASE);
}

function lerRoteiro_(t) {
  var ss = getSS_();
  var tz = ss.getSpreadsheetTimeZone();
  var sh = abaAtiva_(ss, t);
  var headers = lerCabecalhosRoteiro_(sh);
  var I = {};
  COLUNAS_ROTEIRO.forEach(function (n) { I[n] = headerIndex_(headers, n); });

  var rows = [];
  var ultima = ultimaLinhaComAtividade_(sh, I['Atividade'] + 1);
  if (ultima <= 1) return rows;
  var faixa = sh.getRange(2, 1, ultima - 1, MAX_COLUNAS_ROTEIRO);
  var values = faixa.getValues();
  var shown = faixa.getDisplayValues();   // horários: o texto que aparece na célula
  for (var r = 0; r < values.length; r++) {
    var row = values[r], vis = shown[r];
    if (!row[I['Atividade']]) continue;
    var atraso = row[I['Atraso (min)']];
    rows.push({
      rowId: r + 2,
      data: paraDataBR_(row[I['Data']], tz),
      dia: txt_(row[I['Dia da Semana']], tz),
      horaPrevista: paraHHMM_(vis[I['Horário Previsto']]),
      duracao: Number(row[I['Duração (min)']]) || 0,
      terminoPrevisto: paraHHMM_(vis[I['Término Previsto']]),
      atividade: txt_(row[I['Atividade']], tz),
      equipe: txt_(row[I['Equipe Responsável']], tz),
      status: txt_(row[I['Status']], tz) || STATUS_NAO_INICIADO,
      horaRealInicio: paraHHMM_(vis[I['Horário Real de Início']]),
      horaRealFim: paraHHMM_(vis[I['Horário Real de Término']]),
      atraso: (atraso === '' || atraso === null || isNaN(Number(atraso))) ? null : Number(atraso),
      observacoes: txt_(row[I['Observações']], tz),
      atualizadoPor: vis[I['Atualizado por']],
      ultimaEdicao: vis[I['Última Edição']]
    });
  }
  return rows;
}

function lerBase_() {
  var cache = CacheService.getScriptCache();
  var raw = cache.get(CACHE_BASE);
  if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  var t = lerTreino_();
  var base = { rows: lerRoteiro_(t), aviso: getAviso_(t), chat: getChatMessages_(80, t), chamados: getChamados_(t), vigilia: lerVigilia_(t), locais: getLocais_(), treino: t };
  try { cache.put(CACHE_BASE, JSON.stringify(base), CACHE_BASE_SEG); } catch (e) { /* >100KB: segue sem cache */ }
  return base;
}

function getState(token, viewerId, viewerNome, cadastroId) {
  ensureSheets_();
  var base = lerBase_();
  var eu = null, euInvalido = false;
  if (cadastroId) {
    try {
      var p = lerCadastro_().filter(function (x) { return x.id === String(cadastroId); })[0];
      if (p) eu = { id: p.id, nome: p.nome, equipe: p.equipe, coord: p.coord, tel: p.tel }; else euInvalido = true;
    } catch (e) {}
  }
  var online = null, undo = null, editor = false;
  try { online = registrarAcessoEContarOnline_(viewerId, viewerNome); } catch (e) {}
  try { editor = tokenValido_(token); } catch (e) {}
  if (editor) { try { undo = getUndoInfo_(token, base.treino || null); } catch (e) {} }
  return {
    rows: base.rows,
    aviso: base.aviso,
    chat: base.chat,
    chamados: base.chamados || [],
    vigilia: base.vigilia || [],
    locais: base.locais || LOCAIS_PADRAO,
    editor: editor,
    online: online,
    undo: undo ? { descricao: undo.descricao } : null,
    eu: eu,
    euInvalido: euInvalido,
    treino: base.treino ? { dia: base.treino.dia, hora: base.treino.hora, velocidade: base.treino.velocidade,
                            inicioReal: base.treino.inicioReal, por: base.treino.por || '' } : null,
    serverTime: new Date().toISOString()
  };
}

// ------------------------------------------------------------------
// AÇÕES DE EDIÇÃO (token + trava + snapshot pra desfazer)
// ------------------------------------------------------------------
// mudancasFn recebe um "editor de linha" e pode mexer em mais de uma
// linha (ex.: concluir a anterior e iniciar a próxima). Todas entram no
// mesmo desfazer.
function editarLinhas_(token, descricao, mudancasFn) {
  return comLock_(function () {
    var sh = abaAtiva_();
    var headers = lerCabecalhosRoteiro_(sh);
    var col = function (nome) { return headerIndex_(headers, nome) + 1; };
    var fotos = [], carimbo = agoraFormatado_();
    var linha = function (rowId) {
      var atividade = sh.getRange(rowId, col('Atividade')).getDisplayValue();
      if (!atividade) throw new Error('Essa linha não tem atividade.');
      if (!fotos.some(function (f) { return f.rowId === rowId; })) fotos.push(fotoLinha_(sh, headers, rowId));
      return {
        atividade: atividade,
        set: function (nome, valor) { sh.getRange(rowId, col(nome)).setValue(valor); },
        get: function (nome) { return sh.getRange(rowId, col(nome)).getValue(); },
        show: function (nome) { return sh.getRange(rowId, col(nome)).getDisplayValue(); },
        carimbar: function () { sh.getRange(rowId, col('Última Edição')).setValue(textoLiteral_(carimbo)); }
      };
    };
    var desc = mudancasFn(linha) || descricao;
    CacheService.getScriptCache().put(chaveUndo_(token), JSON.stringify({
      linhas: fotos, descricao: desc, carimbo: carimbo
    }), UNDO_TTL_SEG);
  });
}

function calcularAtraso_(horarioFim, termPrevistoTexto) {
  var termPrevisto = paraHHMM_(termPrevistoTexto);
  if (!termPrevisto || !/^\d{2}:\d{2}$/.test(termPrevisto)) return '';
  return diffMin_(paraMin_(horarioFim), paraMin_(termPrevisto));
}

function quemQuando_(L, colHora) {
  var por = L.show('Atualizado por');
  return (por ? ' por ' + por : '') + (L.show(colHora) ? ' às ' + paraHHMM_(L.show(colHora)) : '');
}

function concluirLinha_(L, horario, operador) {
  L.set('Status', STATUS_CONCLUIDO);
  L.set('Horário Real de Término', horario);
  L.set('Atualizado por', textoLiteral_(String(operador || '').slice(0, 40)));
  L.set('Atraso (min)', calcularAtraso_(horario, L.show('Término Previsto')));
  L.carimbar();
}

// concluirId (opcional): atividade em andamento que termina no mesmo horário.
function iniciarAtividade(rowId, horario, operador, token, concluirId) {
  exigirEditor_(token);
  rowId = validarLinha_(rowId); horario = validarHorario_(horario);
  if (concluirId) concluirId = validarLinha_(concluirId);
  editarLinhas_(token, '', function (linha) {
    var L = linha(rowId), st = L.show('Status');
    if (st === STATUS_ANDAMENTO) throw new Error('CONFLITO: "' + L.atividade + '" já foi iniciada' + quemQuando_(L, 'Horário Real de Início') + '.');
    if (st === STATUS_CONCLUIDO) throw new Error('CONFLITO: "' + L.atividade + '" já foi concluída' + quemQuando_(L, 'Horário Real de Término') + '.');
    var desc = 'Iniciar "' + L.atividade + '"';
    if (concluirId && concluirId !== rowId) {
      var A = linha(concluirId);
      if (A.show('Status') === STATUS_ANDAMENTO) { concluirLinha_(A, horario, operador); desc = 'Concluir "' + A.atividade + '" e iniciar "' + L.atividade + '"'; }
    }
    L.set('Status', STATUS_ANDAMENTO);
    L.set('Horário Real de Início', horario);
    L.set('Atualizado por', textoLiteral_(String(operador || '').slice(0, 40)));
    L.carimbar();
    return desc;
  });
  invalidarBase_();
  return getState(token);
}

function concluirAtividade(rowId, horario, operador, token) {
  exigirEditor_(token);
  rowId = validarLinha_(rowId); horario = validarHorario_(horario);
  editarLinhas_(token, '', function (linha) {
    var L = linha(rowId);
    if (L.show('Status') === STATUS_CONCLUIDO) throw new Error('CONFLITO: "' + L.atividade + '" já foi concluída' + quemQuando_(L, 'Horário Real de Término') + '.');
    concluirLinha_(L, horario, operador);
    return 'Concluir "' + L.atividade + '"';
  });
  invalidarBase_();
  return getState(token);
}

function editarInicio(rowId, horario, token, operador) {
  exigirEditor_(token);
  rowId = validarLinha_(rowId); horario = validarHorario_(horario);
  editarLinhas_(token, '', function (linha) {
    var L = linha(rowId);
    L.set('Horário Real de Início', horario);
    if (operador) L.set('Atualizado por', textoLiteral_(String(operador).slice(0, 40)));
    L.carimbar();
    return 'Editar início de "' + L.atividade + '"';
  });
  invalidarBase_();
  return getState(token);
}

function editarFim(rowId, horario, token, operador) {
  exigirEditor_(token);
  rowId = validarLinha_(rowId); horario = validarHorario_(horario);
  editarLinhas_(token, '', function (linha) {
    var L = linha(rowId);
    L.set('Horário Real de Término', horario);
    L.set('Atraso (min)', calcularAtraso_(horario, L.show('Término Previsto')));
    if (operador) L.set('Atualizado por', textoLiteral_(String(operador).slice(0, 40)));
    L.carimbar();
    return 'Editar término de "' + L.atividade + '"';
  });
  invalidarBase_();
  return getState(token);
}

function reabrirAtividade(rowId, token, operador) {
  exigirEditor_(token);
  rowId = validarLinha_(rowId);
  editarLinhas_(token, '', function (linha) {
    var L = linha(rowId);
    L.set('Status', STATUS_NAO_INICIADO);
    L.set('Horário Real de Início', '');
    L.set('Horário Real de Término', '');
    L.set('Atraso (min)', '');
    if (operador) L.set('Atualizado por', textoLiteral_(String(operador).slice(0, 40)));
    L.carimbar();
    return 'Reabrir "' + L.atividade + '"';
  });
  invalidarBase_();
  return getState(token);
}

function reiniciarDia(dataBR, token) {
  exigirEditor_(token);
  comLock_(function () {
    var ss = getSS_();
    var tz = ss.getSpreadsheetTimeZone();
    var sh = abaAtiva_(ss);
    var headers = lerCabecalhosRoteiro_(sh);
    var iData = headerIndex_(headers, 'Data');
    var iAtiv = headerIndex_(headers, 'Atividade');
    var cStatus = colLetra_(headerIndex_(headers, 'Status') + 1);
    var limpar = ['Horário Real de Início', 'Horário Real de Término', 'Atraso (min)',
                  'Atualizado por', 'Última Edição'].map(function (n) { return colLetra_(headerIndex_(headers, n) + 1); });

    var ultima = ultimaLinhaComAtividade_(sh, iAtiv + 1);
    if (ultima <= 1) return;
    var datas = sh.getRange(2, iData + 1, ultima - 1, 1).getValues();
    var a1Status = [], a1Limpar = [];
    for (var r = 0; r < datas.length; r++) {
      if (paraDataBR_(datas[r][0], tz) !== dataBR) continue;
      var linha = r + 2;
      a1Status.push(cStatus + linha);
      limpar.forEach(function (c) { a1Limpar.push(c + linha); });
    }
    if (a1Status.length) {
      sh.getRangeList(a1Status).setValue(STATUS_NAO_INICIADO);
      sh.getRangeList(a1Limpar).clearContent();
    }
    CacheService.getScriptCache().remove(chaveUndo_(token));
  });
  invalidarBase_();
  return getState(token);
}

// ------------------------------------------------------------------
// AVISO FIXADO
// ------------------------------------------------------------------
function sufixo_(t) { return t ? '_T' : ''; }

function getAviso_(t) {
  var sfx = sufixo_(t);
  var p = PropertiesService.getScriptProperties().getProperties();
  return {
    texto: p[PROP_AVISO_TEXTO + sfx] || '',
    autor: p[PROP_AVISO_AUTOR + sfx] || '',
    timestamp: p[PROP_AVISO_TIMESTAMP + sfx] || ''
  };
}

function fixarAviso(texto, autor, token) {
  exigirEditor_(token);
  var sfx = sufixo_(lerTreino_());
  var props = {};
  props[PROP_AVISO_TEXTO + sfx] = String(texto || '').slice(0, 280);
  props[PROP_AVISO_AUTOR + sfx] = String(autor || '').slice(0, 40);
  props[PROP_AVISO_TIMESTAMP + sfx] = Utilities.formatDate(new Date(), TIMEZONE_REAL, 'dd/MM HH:mm:ss');
  PropertiesService.getScriptProperties().setProperties(props);
  invalidarBase_();
  return getState(token);
}

function removerAviso(token) {
  exigirEditor_(token);
  var sfx = sufixo_(lerTreino_());
  var p = PropertiesService.getScriptProperties();
  p.deleteProperty(PROP_AVISO_TEXTO + sfx);
  p.deleteProperty(PROP_AVISO_AUTOR + sfx);
  p.deleteProperty(PROP_AVISO_TIMESTAMP + sfx);
  invalidarBase_();
  return getState(token);
}

// ------------------------------------------------------------------
// MURAL (aberto a todos)
// ------------------------------------------------------------------
function getChatMessages_(limite, t) {
  var chat = getSS_().getSheetByName(t ? ABA_CHAT_TREINO : ABA_CHAT);
  if (!chat) return [];
  var last = chat.getLastRow();
  if (last < 2) return [];
  var start = Math.max(2, last - limite + 1);
  var values = chat.getRange(start, 1, last - start + 1, 3).getValues();
  return values.map(function (row, i) {
    return {
      id: start + i,
      timestamp: ehData_(row[0]) ? Utilities.formatDate(row[0], TIMEZONE_REAL, 'HH:mm') : String(row[0]),
      nome: txt_(row[1]),
      mensagem: txt_(row[2])
    };
  });
}

function enviarMensagemChat(nome, mensagem, token) {
  nome = String(nome || 'Anônimo').trim().slice(0, 60);
  mensagem = String(mensagem || '').trim().slice(0, 300);
  if (!mensagem) return getState(token);
  var cache = CacheService.getScriptCache();
  var chaveFlood = 'flood_' + Utilities.base64Encode(nome).slice(0, 80);
  if (cache.get(chaveFlood)) throw new Error('Calma! Espere um instante antes de mandar outra mensagem.');
  cache.put(chaveFlood, '1', 2);
  comLock_(function () {
    var nomeAba = lerTreino_() ? ABA_CHAT_TREINO : ABA_CHAT;
    var sh = getSS_().getSheetByName(nomeAba);
    if (!sh) throw new Error('Aba "' + nomeAba + '" não encontrada.');
    sh.appendRow([new Date(), semFormula_(nome), semFormula_(mensagem)]);
  });
  invalidarBase_();
  return getState(token);
}

// ------------------------------------------------------------------
// CHAMADO DA EQUIPE MÉDICA (aberto a todos — emergência não pede senha)
// ------------------------------------------------------------------
// Guarda só: local, urgência, quem chamou, quem atendeu e os horários.
// Nada sobre o que a pessoa tem (dados de saúde / LGPD — há menores).
// "Sinal rápido": um número que muda a cada novidade nos chamados. Os
// celulares da Equipe Médica perguntam só isso a cada 2,5s (não lê a
// planilha, é instantâneo) e buscam o resto quando ele muda.
function marcarChamados_() { CacheService.getScriptCache().put('CH_VER', String(Date.now()), 21600); }
function verChamados() { return CacheService.getScriptCache().get('CH_VER') || '0'; }

function abaChamados_(t) {
  if (t === undefined) t = lerTreino_();
  var nome = t ? ABA_CHAMADOS_TREINO : ABA_CHAMADOS;
  var sh = getSS_().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Recarregue o painel.');
  return sh;
}

function getChamados_(t) {
  var sh = getSS_().getSheetByName(t ? ABA_CHAMADOS_TREINO : ABA_CHAMADOS);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var start = Math.max(2, last - 39);
  var v = sh.getRange(start, 1, last - start + 1, COLUNAS_CHAMADOS.length).getValues();
  var lista = v.filter(function (r) { return r[0]; });
  var ativos = lista.filter(function (r) { return r[6] === CH_ABERTO || r[6] === CH_CAMINHO; })
    .map(function (r) { return 'CH_OC_' + r[0]; });
  var oc = ativos.length ? CacheService.getScriptCache().getAll(ativos) : {};
  return lista.map(function (r) {
    return {
      ocorrencia: oc['CH_OC_' + r[0]] || '',
      id: String(r[0]), aberto: Number(r[2]) || 0, local: txt_(r[3]), urgencia: txt_(r[4]),
      quem: txt_(r[5]), status: txt_(r[6]), por: txt_(r[7]),
      respondido: Number(r[8]) || 0, encerrado: Number(r[9]) || 0, encerradoPor: txt_(r[10])
    };
  });
}

function acharChamado_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (var i = ids.length - 1; i >= 0; i--) if (ids[i][0] === String(id)) return i + 2;
  return 0;
}

function chamarMedico(local, urgencia, nome, viewerId, token, ocorrencia, tel) {
  ocorrencia = String(ocorrencia || '').replace(/[^a-z]/g, '').slice(0, 20);
  local = String(local || '').trim().slice(0, 60) || 'Local não informado';
  urgencia = urgencia === 'urgente' ? 'urgente' : 'atencao';
  nome = String(nome || '').trim().slice(0, 60) || 'Sem identificação';
  viewerId = String(viewerId || '').slice(0, 64);
  var resp = comLock_(function () {
    var sh = abaChamados_();
    // mesmo aparelho com chamado ainda aberto: devolve o mesmo (evita duplicar)
    var cache = CacheService.getScriptCache(), chaveAp = 'chamado_ap_' + viewerId;
    var anterior = viewerId ? cache.get(chaveAp) : null;
    if (anterior) {
      var a = JSON.parse(anterior), lin = acharChamado_(sh, a.id);
      if (lin) {
        var st = sh.getRange(lin, 7).getDisplayValue();
        if (st === CH_ABERTO || st === CH_CAMINHO) {
          var subiu = urgencia === 'urgente' && sh.getRange(lin, 5).getDisplayValue() !== 'urgente';
          if (urgencia === 'urgente') sh.getRange(lin, 5).setValue('urgente');   // pode subir a urgência
          return { id: a.id, chave: a.chave, avisar: subiu };
        }
      }
    }
    // "C" na frente: o ID nunca vira número na planilha (ex.: "12e45678")
    var id = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 7), chave = Utilities.getUuid();
    sh.appendRow([id, Utilities.formatDate(new Date(), TIMEZONE_REAL, 'dd/MM HH:mm:ss'), Date.now(),
      semFormula_(local), urgencia, semFormula_(nome), CH_ABERTO, '', '', '', '', chave]);
    var novo = { id: id, chave: chave };
    if (viewerId) cache.put(chaveAp, JSON.stringify(novo), 21600);
    return { id: id, chave: chave, avisar: true };
  });
  var avisar = resp.avisar;
  resp = { id: resp.id, chave: resp.chave };
  // a situação (convulsão etc.) fica só no cache, não na planilha
  if (ocorrencia) CacheService.getScriptCache().put('CH_OC_' + resp.id, ocorrencia, 21600);
  CacheService.getScriptCache().put('CH_TEL_' + resp.id, JSON.stringify({ nome: nome, tel: normTel_(tel) }), 21600);
  marcarChamados_();
  invalidarBase_();
  if (avisar) ntfyChamado_(local, urgencia, nome, ocorrencia);   // depois do painel: não atrasa a sirene
  var st = getState(token);
  st.meuChamado = resp;
  return st;
}

function responderChamado(id, nome, token, tel) {
  nome = String(nome || '').trim().slice(0, 60) || 'Equipe médica';
  var localResp = '';
  comLock_(function () {
    var sh = abaChamados_(), lin = acharChamado_(sh, id);
    if (!lin) throw new Error('CONFLITO: Chamado não encontrado.');
    var st = sh.getRange(lin, 7).getDisplayValue();
    if (st === CH_CAMINHO) throw new Error('CONFLITO: ' + sh.getRange(lin, 8).getDisplayValue() + ' já está indo.');
    if (st !== CH_ABERTO) throw new Error('CONFLITO: Esse chamado já foi encerrado.');
    sh.getRange(lin, 7, 1, 3).setValues([[CH_CAMINHO, semFormula_(nome), Date.now()]]);
    CacheService.getScriptCache().put('CH_RESP_' + id, JSON.stringify({ nome: nome, tel: normTel_(tel) }), 21600);
    localResp = sh.getRange(lin, 4).getDisplayValue();
  });
  // avisa (sem som forte) que alguém já está indo, para o resto da equipe não correr junto
  ntfyEnviar_(nome + ' está indo', 'Chamado: ' + (localResp || 'local não informado') + '. Os outros podem ficar onde estão.', 2, ['white_check_mark']);
  marcarChamados_();
  invalidarBase_();
  return getState(token);
}

function encerrarChamado(id, nome, token) {
  nome = String(nome || '').trim().slice(0, 60) || 'Equipe médica';
  comLock_(function () {
    var sh = abaChamados_(), lin = acharChamado_(sh, id);
    if (!lin) throw new Error('CONFLITO: Chamado não encontrado.');
    var st = sh.getRange(lin, 7).getDisplayValue();
    if (st !== CH_ABERTO && st !== CH_CAMINHO) throw new Error('CONFLITO: Esse chamado já foi encerrado.');
    sh.getRange(lin, 7).setValue(CH_ENCERRADO);
    if (st === CH_ABERTO) sh.getRange(lin, 8, 1, 2).setValues([[semFormula_(nome), Date.now()]]);
    sh.getRange(lin, 10, 1, 2).setValues([[Date.now(), semFormula_(nome)]]);
  });
  CacheService.getScriptCache().removeAll(['CH_OC_' + id, 'CH_TEL_' + id, 'CH_RESP_' + id, 'CH_CHAT_' + id]);
  marcarChamados_();
  invalidarBase_();
  return getState(token);
}

// Só quem abriu (tem a chave guardada no aparelho) pode cancelar.
function cancelarChamado(id, chave, token) {
  comLock_(function () {
    var sh = abaChamados_(), lin = acharChamado_(sh, id);
    if (!lin) throw new Error('CONFLITO: Chamado não encontrado.');
    if (sh.getRange(lin, 12).getDisplayValue() !== String(chave || '')) throw new Error('CONFLITO: Só quem abriu o chamado pode cancelar.');
    var st = sh.getRange(lin, 7).getDisplayValue();
    if (st !== CH_ABERTO && st !== CH_CAMINHO) return;
    sh.getRange(lin, 7).setValue(CH_CANCELADO);
    sh.getRange(lin, 10, 1, 2).setValues([[Date.now(), 'quem chamou']]);
  });
  CacheService.getScriptCache().removeAll(['CH_OC_' + id, 'CH_TEL_' + id, 'CH_RESP_' + id, 'CH_CHAT_' + id]);
  marcarChamados_();
  invalidarBase_();
  return getState(token);
}

// ---- ATENDIMENTO: contatos + chat entre quem chamou e quem atende ----
// auth = { chave, cadastroId, token }. Quem pode ver:
//   'chamou' → tem a chave do chamado (guardada no aparelho que chamou)
//   'equipe' → editor, ou cadastrado na Equipe Médica / Coordenação
function papelAtendimento_(sh, lin, auth) {
  auth = auth || {};
  if (auth.chave && sh.getRange(lin, 12).getDisplayValue() === String(auth.chave)) return 'chamou';
  if (tokenValido_(auth.token)) return 'equipe';
  if (auth.cadastroId) {
    var p = lerCadastro_().filter(function (x) { return x.id === String(auth.cadastroId); })[0];
    if (p && /medic|saude|enferm|socorr|coordena|dirigente/.test(normTxt_(p.equipe))) return 'equipe';
  }
  return null;
}
function jsonCache_(k) { var v = CacheService.getScriptCache().get(k); try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }

function atendimento(id, auth) {
  var sh = abaChamados_(), lin = acharChamado_(sh, id);
  if (!lin) throw new Error('CONFLITO: Chamado não encontrado.');
  var papel = papelAtendimento_(sh, lin, auth);
  if (!papel) throw new Error('CONFLITO: Só quem chamou e a equipe médica podem ver este atendimento.');
  var r = sh.getRange(lin, 1, 1, 11).getValues()[0];
  var status = String(r[6]), aberto = status === CH_ABERTO || status === CH_CAMINHO;
  var chamou = jsonCache_('CH_TEL_' + id) || { nome: txt_(r[5]), tel: '' };
  var resp = jsonCache_('CH_RESP_' + id);
  return {
    id: String(id), papel: papel, status: status, local: txt_(r[3]), urgencia: txt_(r[4]),
    ocorrencia: CacheService.getScriptCache().get('CH_OC_' + id) || '',
    aberto: Number(r[2]) || 0,
    // os telefones só aparecem enquanto o atendimento está ativo
    chamou: { nome: chamou.nome, tel: aberto ? chamou.tel : '' },
    resp: resp ? { nome: resp.nome, tel: aberto ? resp.tel : '' } : null,
    msgs: aberto ? (jsonCache_('CH_CHAT_' + id) || []) : []
  };
}

function enviarMsgAtendimento(id, auth, texto, nome) {
  texto = String(texto || '').trim().slice(0, 300);
  if (!texto) return atendimento(id, auth);
  comLock_(function () {
    var sh = abaChamados_(), lin = acharChamado_(sh, id);
    if (!lin) throw new Error('CONFLITO: Chamado não encontrado.');
    var papel = papelAtendimento_(sh, lin, auth);
    if (!papel) throw new Error('CONFLITO: Sem acesso a este atendimento.');
    var st = sh.getRange(lin, 7).getDisplayValue();
    if (st !== CH_ABERTO && st !== CH_CAMINHO) throw new Error('CONFLITO: Este atendimento já foi encerrado.');
    var msgs = jsonCache_('CH_CHAT_' + id) || [];
    msgs.push({ de: papel, nome: String(nome || '').slice(0, 60), texto: texto, t: Date.now() });
    CacheService.getScriptCache().put('CH_CHAT_' + id, JSON.stringify(msgs.slice(-60)), 21600);
  });
  marcarChamados_();
  return atendimento(id, auth);
}

// ------------------------------------------------------------------
// CADASTRO DE EQUIPISTAS
// ------------------------------------------------------------------
// A lista inteira NÃO vai para todos os celulares: a busca é feita aqui
// no servidor e devolve no máximo 8 nomes (mínimo 3 letras digitadas).
function normTxt_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
// Telefone: só dígitos, com 55 na frente (formato do WhatsApp). '' se inválido.
function normTel_(t) {
  var d = String(t || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return (d.length === 12 || d.length === 13) && d.indexOf('55') === 0 ? d : '';
}
function novoIdPessoa_() { return 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 7); }
function ehSim_(v) { return /^(s|sim|x|1|true|verdadeiro|coordena|coord)$/i.test(String(v || '').trim()); }

function abaCadastro_() {
  var sh = getSS_().getSheetByName(ABA_CADASTRO);
  if (!sh) throw new Error('Aba "' + ABA_CADASTRO + '" não encontrada. Recarregue o painel.');
  return sh;
}

// Lê a aba. Linhas digitadas direto na planilha (sem ID) ou com ID
// repetido (linha copiada) recebem ID novo em "semId".
function lerCadastroPlanilha_(sh) {
  var lista = [], semId = [], vistos = {};
  if (!sh || sh.getLastRow() < 2) return { lista: lista, semId: semId };
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues();
  v.forEach(function (r, i) {
    var nome = String(r[1]).trim();
    if (!nome) return;
    var id = String(r[0]).trim();
    if (!id || vistos[id]) { id = novoIdPessoa_(); semId.push({ linha: i + 2, id: id }); }
    vistos[id] = true;
    lista.push({ id: id, nome: nome, equipe: String(r[2]).trim(), coord: ehSim_(r[3]), tel: normTel_(r[5]), linha: i + 2 });
  });
  return { lista: lista, semId: semId };
}

function gravarIds_(sh, semId) {
  semId.forEach(function (x) { sh.getRange(x.linha, 1).setValue(x.id); });
}

function lerCadastro_() {
  var cache = CacheService.getScriptCache();
  var raw = cache.get(CACHE_CAD);
  if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  var sh = getSS_().getSheetByName(ABA_CADASTRO);
  var r = lerCadastroPlanilha_(sh), lista = r.lista;
  if (r.semId.length) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(2000)) {
      try { gravarIds_(sh, r.semId); } finally { lock.releaseLock(); }
    } else {
      // sem conseguir gravar o ID agora: esconde essas linhas até a próxima leitura
      var pend = {}; r.semId.forEach(function (x) { pend[x.id] = true; });
      return lista.filter(function (p) { return !pend[p.id]; });
    }
  }
  try { cache.put(CACHE_CAD, JSON.stringify(lista), CACHE_CAD_SEG); } catch (e) {}
  return lista;
}

function buscarCadastro(texto) {
  var q = normTxt_(texto);
  if (q.replace(/ /g, '').length < 3) return [];
  var partes = q.split(' ');
  return lerCadastro_().filter(function (p) {
    var n = normTxt_(p.nome);
    return partes.every(function (x) { return n.indexOf(x) !== -1; });
  }).sort(function (a, b) {
    var ia = normTxt_(a.nome).indexOf(partes[0]) === 0 ? 0 : 1, ib = normTxt_(b.nome).indexOf(partes[0]) === 0 ? 0 : 1;
    return ia - ib || a.nome.localeCompare(b.nome);
  }).slice(0, 8).map(function (p) { return { id: p.id, nome: p.nome, equipe: p.equipe, coord: p.coord, temTel: !!p.tel }; });
}

// A própria pessoa informa o WhatsApp na entrada. Só grava se o cadastro
// ainda estiver SEM telefone (trocar um número existente é com a coordenação).
function salvarMeuTelefone(cadastroId, tel) {
  tel = normTel_(tel);
  if (!tel) throw new Error('CONFLITO: WhatsApp inválido. Use DDD + número.');
  var r = comLock_(function () {
    var sh = abaCadastro_(), lista = cadastroTravado_(sh);
    var p = lista.filter(function (x) { return x.id === String(cadastroId); })[0];
    if (!p) return 'nao';
    if (p.tel) return 'ja';
    sh.getRange(p.linha, 6).setValue(tel);
    return 'ok';
  });
  CacheService.getScriptCache().remove(CACHE_CAD);
  return r;
}

function listarCadastro(token) {
  exigirEditor_(token);
  return lerCadastro_().map(function (p) { return { id: p.id, nome: p.nome, equipe: p.equipe, coord: p.coord, tel: p.tel }; })
    .sort(function (a, b) { return a.equipe.localeCompare(b.equipe) || a.nome.localeCompare(b.nome); });
}

// Dentro da trava: lê a aba e grava IDs que faltarem.
function cadastroTravado_(sh) {
  var r = lerCadastroPlanilha_(sh);
  if (r.semId.length) gravarIds_(sh, r.semId);
  return r.lista;
}

function salvarPessoa(token, p) {
  exigirEditor_(token);
  p = p || {};
  var nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  var equipe = String(p.equipe || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (nome.length < 2) throw new Error('CONFLITO: Digite o nome.');
  if (!equipe) throw new Error('CONFLITO: Escolha a equipe.');
  comLock_(function () {
    var sh = abaCadastro_(), lista = cadastroTravado_(sh);
    var dup = lista.filter(function (x) { return x.id !== p.id && normTxt_(x.nome) === normTxt_(nome) && normTxt_(x.equipe) === normTxt_(equipe); })[0];
    if (dup) throw new Error('CONFLITO: ' + nome + ' já está cadastrado(a) em ' + equipe + '.');
    var tel = normTel_(p.tel);
    if (String(p.tel || '').replace(/\D/g, '') && !tel) throw new Error('CONFLITO: WhatsApp inválido. Use DDD + número, ex.: (87) 99999-9999.');
    var row = [p.id || novoIdPessoa_(), semFormula_(nome), semFormula_(equipe), p.coord ? 'Sim' : '', agoraFormatado_(), tel];
    if (p.id) {
      var atual = lista.filter(function (x) { return x.id === p.id; })[0];
      if (!atual) throw new Error('CONFLITO: Essa pessoa não está mais no cadastro.');
      sh.getRange(atual.linha, 1, 1, row.length).setValues([row]);
    } else {
      sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    }
  });
  CacheService.getScriptCache().remove(CACHE_CAD);
  return listarCadastro(token);
}

function removerPessoa(token, id) {
  exigirEditor_(token);
  comLock_(function () {
    var sh = abaCadastro_(), lista = cadastroTravado_(sh);
    var atual = lista.filter(function (x) { return x.id === String(id); })[0];
    if (!atual) throw new Error('CONFLITO: Essa pessoa já tinha sido removida.');
    sh.deleteRow(atual.linha);
  });
  CacheService.getScriptCache().remove(CACHE_CAD);
  return listarCadastro(token);
}

// Uma pessoa por linha: "Nome ; Equipe ; WhatsApp ; Sim" (também aceita
// TAB — colar do Sheets/Excel — ou vírgula). Depois da equipe, o que for
// número vira WhatsApp e "Sim" marca quem coordena (em qualquer ordem).
function importarCadastro(token, texto) {
  exigirEditor_(token);
  var linhas = String(texto || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(String).slice(0, 600);
  var res = { adicionados: 0, ignorados: [] };
  comLock_(function () {
    var sh = abaCadastro_(), lista = cadastroTravado_(sh), agora = agoraFormatado_();
    var existe = {}; lista.forEach(function (x) { existe[normTxt_(x.nome) + '|' + normTxt_(x.equipe)] = true; });
    var novas = [];
    linhas.forEach(function (l) {
      var sep = l.indexOf('\t') !== -1 ? '\t' : l.indexOf(';') !== -1 ? ';' : ',';
      var c = l.split(sep).map(function (x) { return x.replace(/\s+/g, ' ').trim(); });
      var nome = (c[0] || '').slice(0, 60), equipe = (c[1] || '').slice(0, 60);
      if (/^nome$/i.test(nome)) return;                       // cabeçalho colado junto
      if (nome.length < 2 || !equipe) { res.ignorados.push(l.slice(0, 60)); return; }
      var k = normTxt_(nome) + '|' + normTxt_(equipe);
      if (existe[k]) { res.ignorados.push(l.slice(0, 60) + ' (já cadastrado)'); return; }
      existe[k] = true;
      var extras = c.slice(2), tel = '', coord = false;
      extras.forEach(function (x) { if (normTel_(x)) tel = normTel_(x); else if (ehSim_(x)) coord = true; });
      novas.push([novoIdPessoa_(), semFormula_(nome), semFormula_(equipe), coord ? 'Sim' : '', agora, tel]);
    });
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, 6).setValues(novas);
    res.adicionados = novas.length;
  });
  CacheService.getScriptCache().remove(CACHE_CAD);
  res.lista = listarCadastro(token);
  return res;
}

// ------------------------------------------------------------------
// MODO TREINO
// ------------------------------------------------------------------
function lerTreino_() {
  var raw = PropertiesService.getScriptProperties().getProperty(PROP_TREINO);
  if (!raw) return null;
  try { var t = JSON.parse(raw); return t && t.ativo ? t : null; } catch (e) { return null; }
}

function abaAtiva_(ss, t) {
  ss = ss || getSS_();
  if (t === undefined) t = lerTreino_();
  var nome = t ? ABA_TREINO : ABA_ROTEIRO;
  var sh = ss.getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada.');
  return sh;
}

function iniciarTreino(dataBR, hora, velocidade, operador, token) {
  exigirEditor_(token);
  hora = validarHorario_(hora);
  velocidade = Number(velocidade);
  if ([1, 2, 5, 10].indexOf(velocidade) === -1) velocidade = 1;
  dataBR = String(dataBR || '');
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dataBR)) throw new Error('Dia inválido para o treino.');
  comLock_(function () {
    var ss = getSS_();
    var real = ss.getSheetByName(ABA_ROTEIRO);
    [ABA_TREINO, ABA_CHAT_TREINO, ABA_CHAMADOS_TREINO, ABA_VIGILIA_TREINO].forEach(function (n) { var x = ss.getSheetByName(n); if (x) ss.deleteSheet(x); });

    var vigReal = ss.getSheetByName(ABA_VIGILIA);
    if (vigReal) {
      var vt = vigReal.copyTo(ss).setName(ABA_VIGILIA_TREINO);
      vt.setTabColor('#7fa6ff');
      var vh = cabVig_(vt), vl = vt.getLastRow();
      if (vl > 1) ['Status', 'Chegou', 'Saiu', 'Registrado por', 'Última Edição'].forEach(function (nome) {
        var i = vh.indexOf(nome); if (i !== -1) vt.getRange(2, i + 1, vl - 1, 1).clearContent();
      });
    }

    var t = real.copyTo(ss).setName(ABA_TREINO);
    t.setTabColor('#7fa6ff');
    var headers = lerCabecalhosRoteiro_(t);
    var ultima = ultimaLinhaComAtividade_(t, headerIndex_(headers, 'Atividade') + 1);
    if (ultima > 1) {
      var n = ultima - 1, st = [];
      for (var i = 0; i < n; i++) st.push([STATUS_NAO_INICIADO]);
      t.getRange(2, headerIndex_(headers, 'Status') + 1, n, 1).setValues(st);
      ['Horário Real de Início', 'Horário Real de Término', 'Atraso (min)', 'Atualizado por', 'Última Edição'].forEach(function (nome) {
        t.getRange(2, headerIndex_(headers, nome) + 1, n, 1).clearContent();
      });
    }
    var chat = ss.insertSheet(ABA_CHAT_TREINO);
    chat.getRange(1, 1, 1, 3).setValues([['Timestamp', 'Nome', 'Mensagem']]);
    chat.setTabColor('#7fa6ff');
    var ch = ss.insertSheet(ABA_CHAMADOS_TREINO);
    prepararAbaChamados_(ch);
    ch.setTabColor('#7fa6ff');

    var props = PropertiesService.getScriptProperties();
    [PROP_AVISO_TEXTO, PROP_AVISO_AUTOR, PROP_AVISO_TIMESTAMP].forEach(function (k) { props.deleteProperty(k + '_T'); });
    props.setProperty(PROP_TREINO, JSON.stringify({
      ativo: true, dia: dataBR, hora: hora, velocidade: velocidade,
      inicioReal: Date.now(), por: String(operador || '').slice(0, 40)
    }));
  });
  invalidarBase_();
  return getState(token);
}

function encerrarTreino(token) {
  exigirEditor_(token);
  comLock_(function () {
    var ss = getSS_();
    var props = PropertiesService.getScriptProperties();
    props.deleteProperty(PROP_TREINO);
    [PROP_AVISO_TEXTO, PROP_AVISO_AUTOR, PROP_AVISO_TIMESTAMP].forEach(function (k) { props.deleteProperty(k + '_T'); });
    [ABA_TREINO, ABA_CHAT_TREINO, ABA_CHAMADOS_TREINO, ABA_VIGILIA_TREINO].forEach(function (n) { var x = ss.getSheetByName(n); if (x) ss.deleteSheet(x); });
  });
  invalidarBase_();
  return getState(token);
}

// ------------------------------------------------------------------
// VIGÍLIA — escala de visitas à capela
// ------------------------------------------------------------------
// O horário de cada faixa é FIXO. O app só registra o que as equipes
// fizeram (chegou / saiu / não veio) e as mudanças de escala (trocar de
// horário, permutar com outra equipe, outra equipe cobrir um vago).
// Tudo grava "Última Edição"; o celular manda a que viu, e o servidor
// recusa se outra pessoa mexeu no mesmo horário nesse meio tempo.

// Datas da sexta/sábado/domingo tiradas da aba Roteiro (pelo nome do dia).
function datasPorDia_(ss) {
  var mapa = {};
  try {
    var sh = ss.getSheetByName(ABA_ROTEIRO), h = lerCabecalhosRoteiro_(sh);
    var iD = h.indexOf('Data'), iS = h.indexOf('Dia da Semana');
    if (iD === -1 || iS === -1 || sh.getLastRow() < 2) return mapa;
    var n = Math.min(sh.getLastRow(), MAX_LINHAS_ROTEIRO) - 1;
    var v = sh.getRange(2, 1, n, MAX_COLUNAS_ROTEIRO).getDisplayValues();
    v.forEach(function (r) {
      var k = normTxt_(r[iS]).slice(0, 3), d = String(r[iD]).trim();
      if (k && d && !mapa[k]) mapa[k] = d;
    });
  } catch (e) {}
  return mapa;
}

function criarVigilia_(ss) {
  var sh = ss.insertSheet(ABA_VIGILIA);
  try {
    sh.getRange(1, 1, 1, COLUNAS_VIGILIA.length).setValues([COLUNAS_VIGILIA]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, 600, COLUNAS_VIGILIA.length).setNumberFormat('@');   // tudo texto: hora não vira data
    var datas = datasPorDia_(ss);
    var linhas = ESCALA_VIGILIA_PADRAO.map(function (x) {
      return [datas[normTxt_(x[0]).slice(0, 3)] || '', x[0], x[1], x[2], x[3], x[4], '', '', '', '', x[5] || '', '', x[4] === 'Equipe' ? x[3] : ''];
    });
    sh.getRange(2, 1, linhas.length, COLUNAS_VIGILIA.length).setValues(linhas);
    sh.setColumnWidth(5, 260); sh.setColumnWidth(11, 260);
    sh.setTabColor('#7a5cc7');
  } catch (err) { ss.deleteSheet(sh); throw err; }
}

function abaVig_(t, ss) {
  if (t === undefined) t = lerTreino_();
  return (ss || getSS_()).getSheetByName(t ? ABA_VIGILIA_TREINO : ABA_VIGILIA);
}
function cabVig_(sh) {
  return sh.getRange(1, 1, 1, COLUNAS_VIGILIA.length + 4).getDisplayValues()[0].map(function (h) { return String(h || '').trim(); });
}

function lerVigilia_(t) {
  var sh = abaVig_(t);
  if (!sh || sh.getLastRow() < 2) return [];
  var h = cabVig_(sh), I = {};
  COLUNAS_VIGILIA.forEach(function (n) { I[n] = h.indexOf(n); });
  if (I['Início'] === -1) return [];
  var v = sh.getRange(2, 1, Math.min(sh.getLastRow(), 600) - 1, h.length).getDisplayValues();
  var c = function (r, n) { return I[n] === -1 ? '' : String(r[I[n]] || '').trim(); };
  var out = [];
  v.forEach(function (r, i) {
    var ini = paraHHMM_(c(r, 'Início'));
    if (!/^\d{2}:\d{2}$/.test(ini)) return;
    out.push({
      rowId: i + 2, data: c(r, 'Data'), dia: c(r, 'Dia'), inicio: ini, fim: paraHHMM_(c(r, 'Fim')),
      equipe: c(r, 'Equipe'), tipo: c(r, 'Tipo'), status: c(r, 'Status'),
      chegou: paraHHMM_(c(r, 'Chegou')), saiu: paraHHMM_(c(r, 'Saiu')), por: c(r, 'Registrado por'),
      obs: c(r, 'Observação'), editado: c(r, 'Última Edição'), original: c(r, 'Escala original')
    });
  });
  return out;
}

// Quem pode registrar: editor, ou alguém da Equipe de Vigília pelo cadastro.
function podeVigilia_(auth) {
  auth = auth || {};
  if (tokenValido_(auth.token)) return true;
  if (auth.cadastroId) {
    var p = lerCadastro_().filter(function (x) { return x.id === String(auth.cadastroId); })[0];
    if (p && /vigil/.test(normTxt_(p.equipe))) return true;
  }
  return false;
}
function exigirVigilia_(auth) {
  if (!podeVigilia_(auth)) throw new Error('CONFLITO: Só a Equipe de Vigília (identificada pelo cadastro) ou um editor pode registrar na vigília.');
}

// Campos que o celular pode mudar, e como validar cada um.
var VIG_CAMPOS = {
  status: { col: 'Status', ok: function (v) { return VIG_STATUS.indexOf(v) !== -1; } },
  chegou: { col: 'Chegou', ok: function (v) { return v === '' || /^\d{2}:\d{2}$/.test(v); } },
  saiu: { col: 'Saiu', ok: function (v) { return v === '' || /^\d{2}:\d{2}$/.test(v); } },
  equipe: { col: 'Equipe', ok: function (v) { return v.length <= 90; } },
  tipo: { col: 'Tipo', ok: function (v) { return VIG_TIPOS.indexOf(v) !== -1; } },
  obs: { col: 'Observação', ok: function (v) { return v.length <= 160; } }
};

function vigLinha_(sh, h, rowId, esperado) {
  rowId = Number(rowId);
  if (!(rowId >= 2 && rowId <= 600 && Math.floor(rowId) === rowId)) throw new Error('CONFLITO: Horário inválido.');
  var vals = sh.getRange(rowId, 1, 1, h.length).getDisplayValues()[0];
  var get = function (n) { var i = h.indexOf(n); return i === -1 ? '' : String(vals[i] || '').trim(); };
  if (!get('Início')) throw new Error('CONFLITO: Esse horário não existe mais na escala. Atualize a tela.');
  if (esperado !== undefined && esperado !== null && get('Última Edição') !== String(esperado))
    throw new Error('CONFLITO: Outra pessoa acabou de mexer nesse horário (' + (get('Registrado por') || 'alguém') + '). Confira e tente de novo.');
  return { rowId: rowId, get: get };
}
function vigGravar_(sh, h, rowId, mud, nome, carimbo) {
  Object.keys(mud).forEach(function (k) {
    var cfg = VIG_CAMPOS[k]; if (!cfg) return;
    var v = String(mud[k] == null ? '' : mud[k]).trim();
    if (k === 'chegou' || k === 'saiu') v = v ? validarHorario_(v) : '';
    if (!cfg.ok(v)) throw new Error('CONFLITO: Valor inválido (' + k + ').');
    var i = h.indexOf(cfg.col); if (i === -1) return;
    sh.getRange(rowId, i + 1).setValue(semFormula_(v));
  });
  var iP = h.indexOf('Registrado por'), iE = h.indexOf('Última Edição');
  if (iP !== -1) sh.getRange(rowId, iP + 1).setValue(semFormula_(String(nome || '').slice(0, 40)));
  if (iE !== -1) sh.getRange(rowId, iE + 1).setValue(carimbo);
}

// Muda um horário: status (chegou/saiu/não veio), horários, ou a equipe
// (quando outra equipe cobre um vago / quem não veio).
function vigSalvar(rowId, mud, esperado, auth) {
  exigirVigilia_(auth);
  comLock_(function () {
    var sh = abaVig_(); if (!sh) throw new Error('CONFLITO: Aba "Vigília" não encontrada.');
    var h = cabVig_(sh);
    var L = vigLinha_(sh, h, rowId, esperado);
    if (/^momento$/i.test(L.get('Tipo')) && (mud.status || mud.equipe !== undefined)) throw new Error('CONFLITO: Esse horário é um momento fixo, não uma visita de equipe.');
    vigGravar_(sh, h, L.rowId, mud || {}, auth && auth.nome, agoraFormatado_());
  });
  invalidarBase_();
  return getState(auth && auth.token, null, null, auth && auth.cadastroId);
}

// modo 'mover': a equipe do horário A vai para o horário B (vago ou de
// quem não veio); A fica vago. modo 'permutar': A e B trocam de equipe.
function vigTrocar(rowA, rowB, modo, espA, espB, auth) {
  exigirVigilia_(auth);
  comLock_(function () {
    var sh = abaVig_(); if (!sh) throw new Error('CONFLITO: Aba "Vigília" não encontrada.');
    var h = cabVig_(sh), carimbo = agoraFormatado_(), nome = auth && auth.nome;
    var A = vigLinha_(sh, h, rowA, espA), B = vigLinha_(sh, h, rowB, espB);
    if (A.rowId === B.rowId) throw new Error('CONFLITO: Escolha outro horário.');
    if (/^momento$/i.test(A.get('Tipo')) || /^momento$/i.test(B.get('Tipo'))) throw new Error('CONFLITO: Momentos fixos não entram em troca.');
    var eqA = A.get('Equipe'), eqB = B.get('Equipe');
    if (!eqA) throw new Error('CONFLITO: O horário de origem não tem equipe.');
    var quando = function (L) { return (L.get('Dia') ? L.get('Dia').slice(0, 3) + ' ' : '') + L.get('Início'); };
    var limpo = { status: '', chegou: '', saiu: '' };
    if (modo === 'mover') {
      var bLivre = !eqB || /^vago$/i.test(B.get('Tipo')) || B.get('Status') === 'Não veio';
      if (!bLivre) throw new Error('CONFLITO: Esse horário já tem equipe. Use "trocar com".');
      vigGravar_(sh, h, B.rowId, Object.assign({ equipe: eqA, tipo: 'Equipe', obs: 'remarcada (era ' + quando(A) + ')' + (eqB ? ' · ' + eqB + ' não veio' : '') }, limpo), nome, carimbo);
      vigGravar_(sh, h, A.rowId, Object.assign({ equipe: '', tipo: 'Vago', obs: eqA + ' foi para ' + quando(B) }, limpo), nome, carimbo);
    } else if (modo === 'permutar') {
      if (!eqB) throw new Error('CONFLITO: Esse horário está vago. Use "mover para cá".');
      if (A.get('Status') || B.get('Status')) throw new Error('CONFLITO: Só dá para trocar horários que ainda não começaram.');
      vigGravar_(sh, h, A.rowId, Object.assign({ equipe: eqB, tipo: 'Equipe', obs: 'trocou com ' + eqA + ' (' + quando(B) + ')' }, limpo), nome, carimbo);
      vigGravar_(sh, h, B.rowId, Object.assign({ equipe: eqA, tipo: 'Equipe', obs: 'trocou com ' + eqB + ' (' + quando(A) + ')' }, limpo), nome, carimbo);
    } else throw new Error('CONFLITO: Troca inválida.');
  });
  invalidarBase_();
  return getState(auth && auth.token, null, null, auth && auth.cadastroId);
}

// Contatos (WhatsApp) de quem coordena cada equipe — só para quem opera a vigília.
function vigContatos(equipes, auth) {
  exigirVigilia_(auth);
  var lista = lerCadastro_(), out = {};
  var nEq = function (s) { return normTxt_(s).replace(/^(eq\.|equipe)\s*(de |da |do )?/, '').trim(); };
  (equipes || []).slice(0, 60).forEach(function (eq) {
    var alvo = nEq(eq);
    var pessoas = lista.filter(function (p) { return p.tel && nEq(p.equipe) === alvo; })
      .sort(function (a, b) { return (b.coord ? 1 : 0) - (a.coord ? 1 : 0); }).slice(0, 3)
      .map(function (p) { return { nome: p.nome, tel: p.tel, coord: !!p.coord }; });
    if (pessoas.length) out[eq] = pessoas;
  });
  return out;
}

// ------------------------------------------------------------------
// LOCAIS DO CHAMADO MÉDICO
// ------------------------------------------------------------------
function limparLocais_(lista) {
  var vistos = {}, out = [];
  (Array.isArray(lista) ? lista : []).slice(0, 20).forEach(function (l) {
    var n = String((l && l.n) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    var k = normTxt_(n);
    if (!n || k === 'outro' || vistos[k]) return;
    vistos[k] = true;
    var i = String((l && l.i) || '');
    out.push({ n: n, i: ICONES_LOCAL.indexOf(i) !== -1 ? i : 'pin' });
  });
  return out;
}

function getLocais_() {
  var raw = PropertiesService.getScriptProperties().getProperty(PROP_LOCAIS);
  if (!raw) return LOCAIS_PADRAO;
  try { var l = limparLocais_(JSON.parse(raw)); return l.length ? l : LOCAIS_PADRAO; } catch (e) { return LOCAIS_PADRAO; }
}

// Quem pode mudar: editor (senha) ou Coordenação/Dirigente pelo cadastro.
function salvarLocais(lista, auth) {
  auth = auth || {};
  var pode = tokenValido_(auth.token);
  if (!pode && auth.cadastroId) {
    var p = lerCadastro_().filter(function (x) { return x.id === String(auth.cadastroId); })[0];
    pode = !!(p && /coordena|dirigente/.test(normTxt_(p.equipe)));
  }
  if (!pode) throw new Error('CONFLITO: Só a coordenação (identificada pelo cadastro) ou um editor pode mudar os locais.');
  var limpos = limparLocais_(lista);
  if (!limpos.length) throw new Error('CONFLITO: Deixe pelo menos um local.');
  PropertiesService.getScriptProperties().setProperty(PROP_LOCAIS, JSON.stringify(limpos));
  invalidarBase_();
  return getState(auth.token, null, null, auth.cadastroId);
}

// ------------------------------------------------------------------
// ALARME PELO APP NTFY (toca com o celular bloqueado)
// ------------------------------------------------------------------
function ntfyCfg_() {
  var props = PropertiesService.getScriptProperties();
  var cfg = null;
  try { cfg = JSON.parse(props.getProperty(PROP_NTFY) || 'null'); } catch (e) {}
  if (!cfg || !cfg.topico) {
    cfg = { topico: novoTopicoNtfy_(), ativo: true };
    props.setProperty(PROP_NTFY, JSON.stringify(cfg));
  }
  return cfg;
}
function novoTopicoNtfy_() { return 'ejc-betania-' + Utilities.getUuid().replace(/-/g, '').slice(0, 18); }
function urlPainel_() {
  try {
    var site = CacheService.getScriptCache().get('SITE_APP') || PropertiesService.getScriptProperties().getProperty('SITE_APP');
    return site || ScriptApp.getService().getUrl() || '';
  } catch (e) { return ''; }
}

// Nunca derruba o chamado: se o ntfy falhar, o painel segue normal.
function ntfyEnviar_(titulo, msg, prioridade, tags, forcar) {
  try {
    var cfg = ntfyCfg_();
    if (!cfg.ativo && !forcar) return false;
    var corpo = { topic: cfg.topico, title: (lerTreino_() ? '[TREINO] ' : '') + titulo, message: msg, priority: prioridade, tags: tags || [] };
    var url = urlPainel_();
    if (url) corpo.click = url;
    var r = UrlFetchApp.fetch(NTFY_SERVIDOR, { method: 'post', contentType: 'application/json; charset=utf-8',
      payload: JSON.stringify(corpo), muteHttpExceptions: true });
    return r.getResponseCode() < 300;
  } catch (e) { return false; }
}

function ntfyChamado_(local, urgencia, nome, ocorrencia) {
  if (/^rx/.test(ocorrencia || '')) {
    ntfyEnviar_('Pedido simples · ' + local.replace(/\s*—\s*pedido simples$/, ''), 'Pedido de ' + nome + '. Sem urgência — abra o painel para atender.', 3, ['pill']);
  } else if (urgencia === 'urgente') {
    ntfyEnviar_('URGENTE · ' + local, 'Chamado por ' + nome + '. Vá agora e abra o painel.', 5, ['rotating_light']);
  } else {
    ntfyEnviar_('Chamado médico · ' + local, 'Chamado por ' + nome + ' · precisa de atenção. Abra o painel.', 4, ['warning']);
  }
}

// Quem pode ver o tópico: editor, ou Equipe Médica / Coordenação pelo cadastro.
function papelNtfy_(auth) {
  auth = auth || {};
  if (tokenValido_(auth.token)) return 'admin';
  if (auth.cadastroId) {
    var p = lerCadastro_().filter(function (x) { return x.id === String(auth.cadastroId); })[0];
    if (p) {
      var eq = normTxt_(p.equipe);
      if (/coordena|dirigente/.test(eq)) return 'admin';
      if (/medic|saude|enferm|socorr/.test(eq)) return 'equipe';
    }
  }
  return null;
}
function exigirNtfy_(auth, admin) {
  var papel = papelNtfy_(auth);
  if (!papel || (admin && papel !== 'admin'))
    throw new Error('CONFLITO: ' + (admin ? 'Só a coordenação (pelo cadastro) ou um editor pode mudar isso.'
      : 'Só a Equipe Médica e a Coordenação (identificadas pelo cadastro) veem o alarme. Entre com seu nome do cadastro em Configurações.'));
  return papel;
}

function ntfyInfo(auth) {
  var papel = exigirNtfy_(auth);
  var cfg = ntfyCfg_();
  return { topico: cfg.topico, ativo: !!cfg.ativo, servidor: NTFY_SERVIDOR, admin: papel === 'admin' };
}

function ntfyTestar(auth, nome) {
  exigirNtfy_(auth);
  var ok = ntfyEnviar_('Teste do alarme', 'Se este aviso tocou com a tela bloqueada, está tudo certo. (teste de ' + String(nome || 'alguém').slice(0, 40) + ')', 5, ['rotating_light'], true);
  if (!ok) throw new Error('CONFLITO: Não consegui falar com o ntfy agora. Confira a internet e tente de novo.');
  return true;
}

// mud = { ativo: true/false } ou { trocarTopico: true }
function ntfySalvar(auth, mud) {
  exigirNtfy_(auth, true);
  mud = mud || {};
  var cfg = ntfyCfg_();
  if (mud.ativo !== undefined) cfg.ativo = !!mud.ativo;
  if (mud.trocarTopico) cfg.topico = novoTopicoNtfy_();
  PropertiesService.getScriptProperties().setProperty(PROP_NTFY, JSON.stringify(cfg));
  return ntfyInfo(auth);
}

// Rode UMA VEZ pelo editor do Apps Script (selecione "autorizarNtfy" e
// clique em Executar): o Google pede a autorização de serviço externo,
// manda um teste para o tópico e mostra o nome dele no registro.
function autorizarNtfy() {
  var cfg = ntfyCfg_();
  var ok = ntfyEnviar_('Alarme do Painel do Tempo ligado', 'Tópico ativo: ' + cfg.topico, 3, ['white_check_mark'], true);
  Logger.log((ok ? 'OK' : 'FALHOU') + ' — tópico do ntfy: ' + cfg.topico);
}
