// O site do jogo, nos 10 celulares: o menu (#/) e a ficha de cada jogador (#/<nome>), os detetives incluídos.
// Os textos vêm de dados/<nome>.json (gerado por grade-script/site-dados.js). Não há servidor: cada celular guarda
// as suas escolhas, e o jogador abre o turno seguinte quando a TV (ou o mestre) chega nele.
const $ = (id) => document.getElementById(id);
const guarda = { // localStorage pode falhar (aba anônima): o jogo segue, só não lembra depois de recarregar
  ler(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  pôr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem memória neste aparelho */ } },
};

// ---------- o menu ----------
// #/ mostra os suspeitos e "Os detetives"; #/detetives, a escolha do perfil (11/12)
let elenco = null;
const inicio = async (dets) => {
  const lista = $('elenco');
  $('t-elenco').textContent = dets ? 'Escolha o seu perfil' : 'Escolha o seu personagem';
  $('volta-menu').hidden = !dets;
  try {
    elenco ||= await (await fetch('dados/elenco.json')).json();
    lista.innerHTML = (dets ? elenco.find((p) => p.perfis).perfis : elenco).map((p) => `<li><a href="#/${p.id}"><span class="elenco-nome">${p.nome}</span><span class="elenco-papel">${p.papel}</span></a></li>`).join('');
  } catch (e) { lista.innerHTML = '<li class="nota">Não consegui carregar os personagens. Confira a internet e recarregue a página.</li>'; }
};

// ---------- a ficha do jogador ----------
let ficha = null, escolhas = {}, marcada = {}, abertura = null;
const det = () => !!ficha.rodadas; // a Strand e o Castellan têm rodadas; os suspeitos, turnos
const partes = () => (det() ? ficha.rodadas : ficha.turnos); // os turnos de um suspeito, as rodadas dos detetives
const salva = () => guarda.pôr(`jantar:${ficha.id}`, escolhas);
// a abertura dos detetives já vem aberta: é o que eles recebem ao chegar
const abertos = () => escolhas.abertos ?? (det() ? 1 : 0);

const desenhaFicha = () => {
  $('aba-ficha').innerHTML = `${det() ? '' : `<img class="ficha-retrato" src="retratos/${ficha.id}.jpg" alt="Retrato de ${ficha.nome}" width="600" height="800">`}<div class="ficha-sub">${ficha.sub.map((s) => `<p>${s}</p>`).join('')}</div>
    ${det() ? '' : '<p class="legenda">Cores fixas no texto: <span class="c-l">lugar</span>, <span class="c-o">objeto-chave</span>, <span class="c-s">ação secreta</span>, <span class="c-v">crime e objetivo</span>, <span class="c-i">instrução de jogo</span>.</p>'}
    ${ficha.ficha.map((c) => `<section class="caixa ${c.cls}"><h2>${c.titulo}</h2>${c.itens.length > 1 ? `<ul>${c.itens.map((i) => `<li>${i}</li>`).join('')}</ul>` : `<div>${c.itens[0]}</div>`}</section>`).join('')}`;
};

// um turno de suspeito: escolher, confirmar e só então ver a cena, o mapa, a memória e o quadro INFO
const revela = (t, o) => `
  <div class="revela">
    <h3>A cena</h3>
    <ol class="cena">${o.cena.map((m) => `<li><p class="cena-hora"><span class="hora">${m.hora}</span> <span class="c-l">${m.lugar}</span>${m.som ? ' <span class="chip">som</span>' : ''}${m.ve ? ' <span class="chip chip--ve">vê alguém</span>' : ''}</p><p>${m.texto}</p>${m.notas.map((n) => `<p class="var">${n}</p>`).join('')}</li>`).join('')}</ol>
    ${o.mapa ? `<h3>O seu caminho</h3><div class="mapa-caixa">${o.mapa}</div><p class="nota">Os números são os momentos da cena. Cada passo tem uma cor, e o número onde ele termina tem a mesma cor. Borda rosa: você viu alguém pelo nome. Círculo branco pequeno: onde o turno começa.</p>` : ''}
    <h3>Memória do turno</h3>
    <ul class="memoria">${o.memoria.map((m) => `<li>${m}</li>`).join('')}</ul>
    <h3>Quadro INFO</h3>
    <table class="info"><tbody>${o.info.map(([n, s]) => `<tr><th scope="row">${n}</th><td>${s}</td></tr>`).join('')}</tbody></table>
    ${t.caixinha && t.caixinha.some(([l]) => l === o.letra) ? `<div class="caixinha"><h3>Se a votação deu A (negar)</h3><p>${t.caixinha.find(([l]) => l === o.letra)[1]}</p></div>` : ''}
  </div>`;

const escolha = (k, rotulo, botoes) => { // as opções (ou o voto), a marcar e depois confirmar
  const m = marcada[k];
  return `<div class="opcoes" role="radiogroup" aria-label="${rotulo}">${botoes.map(([l, html]) => `<button type="button" class="opcao" role="radio" aria-checked="${m === l}" data-chave="${k}" data-letra="${l}"><span class="letra">${l}</span><span>${html}</span></button>`).join('')}</div>
    <button type="button" class="btn btn--primario confirma" data-confirma="${k}" ${m ? '' : 'disabled'}>${m ? `Confirmar ${m}` : 'Escolha uma opção'}</button>`;
};

const votacao = (t) => {
  if (!t.votacao) return '';
  const k = `${t.id}-voto`, v = escolhas[k];
  return `<div class="votacao"><h3>00h10, a votação</h3><p>${t.votacao.tela}</p>
    ${v ? `<p class="feito">Você votou ${v}, ${t.votacao.botoes.find(([b]) => b === v)[1].toLowerCase()}.</p>` : escolha(k, 'Votação', t.votacao.botoes.map(([b, n, txt]) => [b, `<b>${n}</b><br>${txt}`]))}</div>`;
};

const corpoTurno = (t) => {
  const fixa = t.opcoes.length === 1, letra = fixa ? t.opcoes[0].letra : escolhas[t.id];
  const o = t.opcoes.find((x) => x.letra === letra);
  if (o) return `${fixa ? '' : `<p class="feito">Você escolheu ${letra}: ${o.resumo}</p>`}${revela(t, o)}${votacao(t)}`;
  return `<p class="nota">Escolha em segredo. Depois de confirmar, não dá para trocar.</p>${escolha(t.id, `Opções do ${t.nome}`, t.opcoes.map((x) => [x.letra, `${x.resumo}${x.so ? ` <span class="nota">(${x.so})</span>` : ''}`]))}`;
};
const completo = (t) => det() || ((t.opcoes.length === 1 || escolhas[t.id]) && (!t.votacao || escolhas[`${t.id}-voto`]));

// uma rodada dos detetives: o que recebem; cada envelope chega fechado e abre com um toque
const corpoRodada = (r) => r.itens.map((it, i) => {
  if (it.tipo === 'titulo') return `<h3>${it.html}</h3>`;
  if (it.tipo === 'texto') return `<div class="texto">${it.html}</div>`;
  if (it.tipo === 'documento' || escolhas[`env-${it.titulo}`]) return `<div class="doc"><p class="doc-t">${it.titulo}</p>${it.html}</div>`;
  return `<div class="envelope"><svg class="envelope-desenho" viewBox="0 0 64 44" aria-hidden="true"><rect x="2" y="2" width="60" height="40" rx="3"/><path d="M2 5 L32 26 L62 5"/></svg><p class="envelope-t">Você recebeu um envelope anônimo</p><button type="button" class="btn btn--primario" data-envelope="${it.titulo}">Abrir o envelope</button></div>`;
}).join('');

const parte = (t, atual) => {
  const cabeca = `<header class="turno-topo"><h2>${t.nome}</h2><p class="turno-tema">${t.tema}${t.horas ? ` <span class="turno-horas">${t.horas}</span>` : ''}</p></header>${t.abertura ? `<p class="abertura">${t.abertura}</p>` : ''}`;
  const corpo = det() ? corpoRodada(t) : corpoTurno(t);
  if (atual) return `<article class="turno turno--atual" id="parte-${t.id}">${cabeca}${corpo}</article>`;
  const resumo = det() ? '' : t.opcoes.length === 1 ? 'a cena fixa' : `opção ${escolhas[t.id]}`;
  return `<details class="turno" id="parte-${t.id}"><summary><span class="turno-resumo">${t.nome}</span> <span class="nota">${resumo}</span></summary>${cabeca}${corpo}</details>`;
};

// o botão de abrir o turno seguinte: só aparece quando o atual está completo (escolha feita, voto dado)
const proxima = (lista) => {
  const todas = partes(), n = lista.length;
  if (n >= todas.length || (n && !completo(lista[n - 1]))) return '';
  const p = todas[n], quando = det() ? `Quando o mestre chamar ${p.abrir}, toque para abrir.` : `Quando a TV mostrar ${p.abrir}, toque para abrir.`;
  return `<div class="proxima"><p>${quando}</p><button type="button" class="btn btn--secundario" data-abrir="${n + 1}">Abrir ${p.abrir}</button></div>`;
};

// a abertura do suspeito (11/12): quem você é, a história e os convidados, antes do Turno 1 (dados/abertura.json)
const aberturaHtml = () => {
  if (!abertura) return '';
  return `<section class="abertura-jogo">
    <div class="voce"><img src="retratos/${ficha.id}.jpg" alt="" width="600" height="800"><div><p class="nota">Esta noite, você é</p><h2>${ficha.nome}</h2><p>${ficha.sub.join(', ')}</p><p class="nota">${ficha.quarto}</p></div></div>
    <div class="leia"><p>Antes do Turno 1, leia a sua ficha inteira: quem você é, os seus segredos e o que você quer esta noite.</p><button type="button" class="btn btn--primario" data-ir-ficha>Ler a minha ficha</button></div>
    <h3>A história</h3><div class="texto sinopse">${abertura.sinopse}</div>
    <h3>Os convidados</h3><ul class="convidados">${abertura.convidados.map((c) => `<li${c.id === ficha.id ? ' class="eu"' : ''}><img src="${c.retrato}" alt="" width="600" height="800" loading="lazy"><p><b>${c.nome}</b><br><span class="nota">${c.laco}, ${c.idade} anos</span></p></li>`).join('')}</ul>
  </section>`;
};

const desenhaPartes = () => {
  const lista = partes().slice(0, abertos());
  const ult = lista[lista.length - 1];
  // antes do Turno 1, a abertura; depois, ela fica no fim, fechada, para reler
  const ab = det() ? '' : ult ? `<details class="turno"><summary><span class="turno-resumo">A abertura</span> <span class="nota">a história e os convidados</span></summary>${aberturaHtml()}</details>` : aberturaHtml();
  $('aba-turnos').innerHTML = (ult ? '' : ab) + proxima(lista) + (ult ? [ult, ...lista.slice(0, -1).reverse()].map((t) => parte(t, t === ult)).join('') + ab : '');
  // o botão de abrir o próximo fica logo depois do turno atual
  const pr = $('aba-turnos').querySelector('.proxima'), at = $('aba-turnos').querySelector('.turno--atual');
  if (pr && at) at.after(pr);
};

$('aba-turnos').addEventListener('click', (e) => {
  const op = e.target.closest('[data-letra]'), conf = e.target.closest('[data-confirma]'), abrir = e.target.closest('[data-abrir]'), env = e.target.closest('[data-envelope]');
  if (op) { marcada[op.dataset.chave] = op.dataset.letra; desenhaPartes(); document.querySelector(`[data-chave="${op.dataset.chave}"][data-letra="${op.dataset.letra}"]`)?.focus(); }
  if (conf && marcada[conf.dataset.confirma]) { const k = conf.dataset.confirma; escolhas[k] = marcada[k]; salva(); desenhaPartes(); $(`parte-${k.split('-')[0]}`)?.scrollIntoView({ block: 'start' }); }
  if (abrir) {
    escolhas.abertos = Number(abrir.dataset.abrir); salva(); desenhaPartes(); window.scrollTo({ top: 0 });
    // "o celular vibra": um envelope novo chegou (só no Android; o iPhone não deixa a página vibrar)
    if (document.querySelector('.turno--atual .envelope') && navigator.vibrate) navigator.vibrate([160, 90, 160]);
  }
  if (env) { escolhas[`env-${env.dataset.envelope}`] = true; salva(); desenhaPartes(); }
  if (e.target.closest('[data-ir-ficha]')) { document.querySelector('[data-aba="ficha"]').click(); window.scrollTo({ top: 0 }); }
});
document.querySelectorAll('.aba').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.aba').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $('aba-turnos').hidden = b.dataset.aba !== 'turnos'; $('aba-ficha').hidden = b.dataset.aba !== 'ficha';
}));

// recomeçar (11/12): apaga as escolhas do personagem aberto neste celular, só depois de confirmar
const pergunta = (sim) => { $('recomeca').hidden = sim; $('recomeca-certeza').hidden = !sim; };
$('recomeca').addEventListener('click', () => { if (!ficha) return; $('recomeca-quem').textContent = ficha.nome; pergunta(true); $('recomeca-nao').focus(); });
$('recomeca-nao').addEventListener('click', () => { pergunta(false); $('recomeca').focus(); });
$('recomeca-sim').addEventListener('click', () => {
  escolhas = {}; marcada = {}; salva(); desenhaPartes(); pergunta(false);
  document.querySelector('[data-aba="turnos"]').click(); window.scrollTo({ top: 0 });
});

const jogador = async (id) => {
  pergunta(false);
  if (ficha && ficha.id === id) return;
  ficha = null; $('jog-nome').textContent = ''; $('jog-quarto').textContent = '';
  $('aba-turnos').innerHTML = '<p class="nota">Abrindo a sua ficha.</p>'; $('aba-ficha').innerHTML = '';
  try { ficha = await (await fetch(`dados/${encodeURIComponent(id)}.json`)).json(); } catch (e) {
    $('aba-turnos').innerHTML = '<div class="vazio"><h2>Ficha não encontrada</h2><p><a href="#/">Volte ao menu</a> e escolha o seu personagem.</p></div>'; return;
  }
  escolhas = guarda.ler(`jantar:${id}`, {}); marcada = {};
  if (!det() && !abertura) { try { abertura = await (await fetch('dados/abertura.json')).json(); } catch (e) { /* sem a abertura, o celular segue com a ficha e os turnos */ } }
  $('jog-nome').textContent = ficha.nome; $('jog-quarto').textContent = ficha.quarto;
  document.querySelector('[data-aba="turnos"]').textContent = det() ? 'Rodadas' : 'Turnos';
  document.title = `${ficha.nome}, O Jantar das Cinzas`;
  desenhaFicha(); desenhaPartes();
};

// ---------- rotas ----------
const rota = () => {
  const r = location.hash.replace(/^#\/?/, '');
  const menu = !r || r === 'detetives';
  $('inicio').hidden = !menu; $('jogador').hidden = menu;
  document.title = 'O Jantar das Cinzas';
  return menu ? inicio(!!r) : jogador(r);
};
window.addEventListener('hashchange', rota);
rota();
