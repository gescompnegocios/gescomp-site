/* Abertura dividida (T-005, versão 2): Contabilidade | GESCOMP Ensina.
   No computador (900 px ou mais) as duas metades aparecem lado a lado e este arquivo não faz nada visível.
   No celular as metades viram duas abas (role="tablist"): a classe "abas-ativas" na seção liga o visual de abas;
   sem JavaScript as duas metades ficam empilhadas e os dois links do topo levam a cada uma.
   Arquivo externo de propósito: a CSP do site só aceita um script inline (D-004). */
(function () {
  'use strict';
  var secao = document.getElementById('inicio');
  var seletor = secao && secao.querySelector('[data-abas]');
  if (!seletor || !window.matchMedia) return;

  var abas = Array.prototype.slice.call(seletor.querySelectorAll('[data-aba]'));
  var nomes = abas.map(function (a) { return a.getAttribute('data-aba'); });
  var paineis = nomes.map(function (n) { return document.getElementById(n); });
  if (abas.length !== 2 || paineis.indexOf(null) >= 0) return;

  var celular = window.matchMedia('(max-width: 899px)');
  var atual = 0;
  var modoAbas = false;

  function indiceDoEndereco() {
    var nome = (window.location.hash || '').replace(/^#/, '');
    return nomes.indexOf(nome);
  }

  function selecionar(i, focar) {
    var anterior = atual;
    atual = i;
    abas.forEach(function (aba, k) {
      var ativa = k === i;
      aba.setAttribute('aria-selected', ativa ? 'true' : 'false');
      aba.setAttribute('tabindex', ativa ? '0' : '-1');
      paineis[k].hidden = !ativa;
    });
    secao.setAttribute('data-aba', nomes[i]);
    if (focar) abas[i].focus();
    if (anterior !== i) {
      var painel = paineis[i];
      painel.classList.remove('entrando');
      void painel.offsetWidth; // reinicia a animação curta (o CSS a desliga com "reduzir movimento")
      painel.classList.add('entrando');
    }
  }

  function ligarAbas() {
    if (modoAbas) return;
    modoAbas = true;
    secao.classList.add('abas-ativas');
    seletor.setAttribute('role', 'tablist');
    seletor.setAttribute('aria-label', 'Escolha por onde começar');
    abas.forEach(function (aba, k) {
      aba.setAttribute('role', 'tab');
      aba.id = 'aba-' + nomes[k];
      aba.setAttribute('aria-controls', nomes[k]);
      paineis[k].setAttribute('role', 'tabpanel');
      paineis[k].setAttribute('aria-labelledby', aba.id);
    });
    var doEndereco = indiceDoEndereco();
    if (doEndereco >= 0) atual = doEndereco;
    selecionar(atual, false);
    paineis[atual].classList.remove('entrando');
  }

  function desligarAbas() {
    if (!modoAbas) return;
    modoAbas = false;
    secao.classList.remove('abas-ativas');
    secao.removeAttribute('data-aba');
    seletor.removeAttribute('role');
    seletor.removeAttribute('aria-label');
    abas.forEach(function (aba, k) {
      ['role', 'id', 'aria-controls', 'aria-selected', 'tabindex'].forEach(function (a) { aba.removeAttribute(a); });
      ['role', 'aria-labelledby'].forEach(function (a) { paineis[k].removeAttribute(a); });
      paineis[k].hidden = false;
      paineis[k].classList.remove('entrando');
    });
  }

  function ajustar() { if (celular.matches) ligarAbas(); else desligarAbas(); }

  abas.forEach(function (aba, k) {
    aba.addEventListener('click', function (e) {
      if (!modoAbas) return; // sem abas, o link navega até a metade (comportamento normal)
      e.preventDefault();
      selecionar(k, false);
    });
    aba.addEventListener('keydown', function (e) {
      if (!modoAbas) return;
      var destino = -1;
      if (e.key === 'ArrowRight') destino = (k + 1) % abas.length;
      else if (e.key === 'ArrowLeft') destino = (k - 1 + abas.length) % abas.length;
      else if (e.key === 'Home') destino = 0;
      else if (e.key === 'End') destino = abas.length - 1;
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); selecionar(k, false); return; }
      if (destino < 0) return;
      e.preventDefault();
      selecionar(destino, true);
    });
  });

  // #ensina (anúncios, Instagram, links do próprio site) abre direto a aba Ensina no celular.
  window.addEventListener('hashchange', function () {
    var i = indiceDoEndereco();
    if (i < 0 || !modoAbas) return;
    selecionar(i, false);
    secao.scrollIntoView();
  });

  if (celular.addEventListener) celular.addEventListener('change', ajustar);
  else if (celular.addListener) celular.addListener(ajustar);
  ajustar();

  // Aberta com #ensina no celular: o navegador tenta rolar até o painel (que estava empilhado antes
  // do script) e esconderia as abas. Volta ao topo da abertura, sem animação, também depois do load.
  if (modoAbas && indiceDoEndereco() >= 0) {
    var aoTopo = function () { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
    aoTopo();
    window.addEventListener('load', function () { aoTopo(); window.setTimeout(aoTopo, 150); });
  }
})();
