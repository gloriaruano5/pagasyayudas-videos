/* Buscador — interfaz. Usa window.Buscador (motor.js) y window.BUSCADOR_DATOS (lo escribe generar.py).
 * Nada sale del navegador: no hay peticiones, ni cookies, ni almacenamiento. */
(function () {
  "use strict";
  var B = window.Buscador, D = window.BUSCADOR_DATOS;
  var AYUDAS = D.ayudas, raiz = document.getElementById("buscador");
  var resp = {}, historial = [], vistasSi = {}, aviso = null;
  // Modo «afinar»: tras ver los resultados, preguntar solo lo que falta de unas ayudas 🟡.
  var afinar = null; // { ayudas: [...], hechas: {id: 1}, total: n }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function fecha(iso) { var p = iso.split("-"); return +p[2] + "/" + +p[1] + "/" + p[0]; }
  function dias(iso) { return Math.round((new Date(iso + "T00:00:00") - new Date(D.hoy + "T00:00:00")) / 864e5); }
  function nombre(a) { return a.nombre; }
  function basesHechas() { return ["comunidad", "edad", "situacion"].every(function (q) { return resp[q] !== undefined; }); }

  // ------------------------------------------------------------ barra fija
  var barra = el('<div class="bb-barra" hidden><div class="bb-cuenta"></div>' +
    '<button type="button" class="bb-ya">Ver resultados ya</button></div>');
  document.body.appendChild(barra);
  barra.querySelector(".bb-ya").onclick = function () { resultados(); };

  function actualizarBarra(sig) {
    if (!basesHechas()) { barra.hidden = true; return; }
    var r = B.resumen(AYUDAS, resp), hechas = historial.length + 1;
    var total = hechas + (sig && sig.pendientes ? sig.pendientes - 1 : 0);
    barra.hidden = false;
    barra.querySelector(".bb-cuenta").innerHTML =
      "<span>✅ <b>" + r.si.length + "</b> encajan contigo</span> · <span>🟡 <b>" + r.quiza.length +
      "</b> por comprobar</span>" + (sig ? " · <span class=\"bb-n\">Pregunta " + hechas + " de unas " + total + "</span>" : "");
    // Cuando una ayuda pasa a ✅, su nombre se ve un momento.
    r.si.forEach(function (x) {
      if (vistasSi[x.ayuda.id]) return;
      vistasSi[x.ayuda.id] = 1;
      avisar("✅ Encaja: " + nombre(x.ayuda));
    });
  }

  function avisar(texto) {
    if (aviso) aviso.remove();
    aviso = el('<div class="bb-aviso" role="status">' + esc(texto) + "</div>");
    document.body.appendChild(aviso);
    var a = aviso;
    setTimeout(function () { a.classList.add("fuera"); setTimeout(function () { a.remove(); }, 400); }, 2600);
  }

  // ------------------------------------------------------------ preguntas
  function contestar(q, v) {
    resp[q] = v;
    if (afinar) afinar.hechas[q] = 1;
    historial.push(q);
    paso();
  }

  function atras() {
    var q = historial.pop();
    if (q === undefined) return;
    delete resp[q];
    // Si se vuelve atrás, lo contestado después de esa pregunta deja de valer.
    paso();
  }

  function sigAfinar() {
    var faltan = B.pendientes(afinar.ayudas, resp).filter(function (q) { return !afinar.hechas[q]; });
    if (!faltan.length) return null;
    var hechas = Object.keys(afinar.hechas).length;
    return { pregunta: B.PORID[faltan[0]], afinar: true, n: hechas + 1, total: hechas + faltan.length };
  }

  function empezarAfinar(lista) {
    afinar = { ayudas: lista, hechas: {} };
    paso();
  }

  function paso() {
    var sig = afinar ? sigAfinar() : B.siguiente(AYUDAS, resp);
    if (afinar && !sig) { afinar = null; return resultados(); }
    if (afinar) barra.hidden = true; else actualizarBarra(sig);
    if (!sig) return resultados();
    var p = sig.pregunta, h = '<div class="bb-tarjeta">';
    if (sig.afinar) h += '<button type="button" class="bb-atras bb-volver">← Volver a los resultados</button>';
    else if (historial.length) h += '<button type="button" class="bb-atras">← Atrás</button>';
    if (!basesHechas()) h += '<p class="bb-paso">Pregunta ' + (historial.length + 1) + " de 3 para empezar</p>";
    h += "<h2>" + esc(p.texto) + "</h2>";
    if (p.ayuda) h += '<p class="bb-ayuda">' + esc(p.ayuda) + "</p>";
    if (sig.afinar) h += '<p class="bb-decide">Afinando ' + (afinar.ayudas.length === 1 ? "«" + esc(afinar.ayudas[0].nombre) + "»"
      : afinar.ayudas.length + " ayudas") + " · pregunta " + sig.n + " de " + sig.total + "</p>";
    else if (sig.decide) h += '<p class="bb-decide">Esta respuesta decide ' + sig.decide + (sig.decide === 1 ? " ayuda" : " ayudas") + "</p>";
    h += '<div class="bb-opciones">';
    var opciones = p.opciones;
    if (p.tipo === "tramos") opciones = B.tramos(AYUDAS, resp, p.id).map(function (t, i) { return [i, B.nombreTramo(t)]; });
    if (p.tipo === "una" || p.tipo === "tramos") {
      opciones.forEach(function (o) { h += '<button type="button" class="bb-op" data-v="' + esc(o[0]) + '">' + esc(o[1]) + "</button>"; });
    } else if (p.tipo === "varias") {
      opciones.forEach(function (o) {
        h += '<label class="bb-casilla"><input type="checkbox" value="' + esc(o[0]) + '"> ' + esc(o[1]) + "</label>";
      });
      h += '<button type="button" class="bb-seguir">Continuar</button>';
    } else if (p.tipo === "numero") {
      h += '<input class="bb-num" type="number" inputmode="numeric" min="' + p.min + '" max="' + p.max + '" aria-label="' + esc(p.texto) + '">' +
        '<button type="button" class="bb-seguir">Continuar</button>';
    }
    if (!p.sinNoSe) h += '<button type="button" class="bb-op bb-nose" data-v="nose">No lo sé</button>';
    h += "</div></div>";
    raiz.innerHTML = h;
    var tr = p.tipo === "tramos" ? B.tramos(AYUDAS, resp, p.id) : null;
    raiz.querySelectorAll(".bb-op").forEach(function (b) {
      b.onclick = function () {
        var v = b.getAttribute("data-v");
        if (v === "nose") return contestar(p.id, B.NOSE);
        contestar(p.id, tr ? tr[+v] : v);
      };
    });
    var seguir = raiz.querySelector(".bb-seguir");
    if (seguir) seguir.onclick = function () {
      if (p.tipo === "varias") {
        var v = [].map.call(raiz.querySelectorAll("input:checked"), function (i) { return i.value; });
        if (!v.length) return avisar("Marca al menos una opción (o «No lo sé»)");
        contestar(p.id, v);
      } else {
        var n = parseInt(raiz.querySelector(".bb-num").value, 10);
        if (isNaN(n) || n < p.min || n > p.max) return avisar("Escribe un número válido (o «No lo sé»)");
        contestar(p.id, n);
      }
    };
    var at = raiz.querySelector(".bb-atras");
    if (at) at.onclick = sig.afinar ? function () { afinar = null; resultados(); } : atras;
    var foco = raiz.querySelector("h2");
    if (foco) { foco.setAttribute("tabindex", "-1"); foco.focus({ preventScroll: true }); }
    window.scrollTo(0, raiz.offsetTop - 12);
  }

  // ------------------------------------------------------------ resultados
  function plazo(slug) {
    var f = D.fichas[slug] || {};
    if (!f.cierre) return { texto: "Sin fecha de cierre fija", cerrada: false };
    var n = dias(f.cierre);
    if (n < 0) return { texto: "Plazo cerrado el " + fecha(f.cierre), cerrada: true };
    if (n === 0) return { texto: "Último día para pedirla: hoy", cerrada: false, pronto: true };
    return { texto: "Abierta hasta el " + fecha(f.cierre) + " (queda" + (n === 1 ? " 1 día" : "n " + n + " días") + ")", cerrada: false, pronto: n <= 15 };
  }

  function enlaceFicha(slug, texto) {
    return '<a href="' + D.raiz + "ayudas/" + esc(slug) + '/">' + esc(texto) + "</a>";
  }

  function tarjeta(x, tipo) {
    var a = x.ayuda, f = D.fichas[a.ficha] || {}, pl = plazo(a.ficha);
    var h = '<li class="bb-res ' + tipo + '"><h3>' + enlaceFicha(a.ficha, a.nombre) + "</h3>";
    h += '<p class="bb-plazo' + (pl.pronto ? " pronto" : "") + '">' + esc(pl.texto) + "</p><ul class=\"bb-porque\">";
    x.r.lineas.forEach(function (l) {
      var marca = l.ok === true ? "✓" : l.ok === false ? "✗" : "?";
      var clase = l.ok === true ? "ok" : l.ok === false ? "falla" : "duda";
      var txt = l.ok === null && !l.revisar ? "Comprueba: " + l.texto : l.texto;
      h += '<li class="' + clase + '"><span class="m">' + marca + "</span><span>" + esc(txt) +
        "<small>" + esc(l.fuente) + "</small></span></li>";
    });
    if (a.ambito !== "España") h += resp.comunidad === a.ambito
      ? '<li class="ok"><span class="m">✓</span> Vives en ' + esc(a.ambito) + "</li>"
      : '<li class="duda"><span class="m">?</span> Solo para quien vive en ' + esc(a.ambito) + "</li>";
    h += "</ul>";
    if (a.otras_fichas) h += '<p class="bb-mas">Más: ' + a.otras_fichas.map(function (s) {
      return enlaceFicha(s, (D.fichas[s] || {}).titulo || s);
    }).join(" · ") + "</p>";
    if (tipo === "quiza") {
      var faltan = B.pendientes([a], resp).length;
      h += faltan
        ? '<button type="button" class="bb-afinar" data-id="' + esc(a.id) + '">🔎 Afinar: responde ' + faltan +
          (faltan === 1 ? " pregunta más" : " preguntas más") + " para saberlo mejor</button>"
        : '<p class="bb-ver">Lo que falta por comprobar solo lo puede confirmar el organismo que la tramita.</p>';
    }
    if (f.verificado) h += '<p class="bb-ver">Datos comprobados el ' + esc(f.verificado) + ".</p>";
    h += '<p class="bb-legal">No es una comprobación oficial. Confírmalo en <a href="' + esc(a.organismo.url) +
      '" rel="noopener">' + esc(a.organismo.nombre) + "</a>.</p></li>";
    return h;
  }

  function resultados() {
    barra.hidden = true;
    if (aviso) { aviso.remove(); aviso = null; }
    var r = B.resumen(AYUDAS, resp), com = resp.comunidad && resp.comunidad !== B.NOSE ? resp.comunidad : null;
    var cerradas = [];
    function abiertas(lista) {
      return lista.filter(function (x) { if (plazo(x.ayuda.ficha).cerrada) { cerradas.push(x.ayuda.ficha); return false; } return true; });
    }
    var si = abiertas(r.si), quiza = abiertas(r.quiza);
    var h = '<div class="bb-resultados"><h2>Tus resultados</h2>';
    h += '<p class="bb-intro">Según lo que has indicado. Las respuestas no salen de tu móvil o tu ordenador.</p>';

    h += '<section><h3 class="bb-bloque si">✅ Encajan con lo que indicas (' + si.length + ")</h3>";
    h += si.length ? '<ul class="bb-lista">' + si.map(function (x) { return tarjeta(x, "si"); }).join("") + "</ul>"
      : '<p class="bb-vacio">Ninguna encaja del todo con tus respuestas. Mira las de abajo.</p>';
    h += "</section>";

    h += '<section><h3 class="bb-bloque quiza">🟡 Pueden encajar, revisa esto (' + quiza.length + ")</h3>";
    var faltanTodas = B.pendientes(quiza.map(function (x) { return x.ayuda; }), resp).length;
    if (quiza.length > 1 && faltanTodas) h += '<p class="bb-intro">Algunas dependen de datos que todavía no nos has dado.</p>' +
      '<button type="button" class="bb-afinar todas">🔎 Afinar todas: responde ' + faltanTodas +
      (faltanTodas === 1 ? " pregunta más" : " preguntas más") + "</button>";
    h += quiza.length ? '<ul class="bb-lista">' + quiza.map(function (x) { return tarjeta(x, "quiza"); }).join("") + "</ul>"
      : '<p class="bb-vacio">Ninguna.</p>';
    h += "</section>";

    var segun = D.segun.filter(function (s) {
      if (s.ambito !== "España" && s.ambito !== com) return false;
      if (s.edad_min && typeof resp.edad === "number" && resp.edad < s.edad_min) return false;
      if (s.edad_max && typeof resp.edad === "number" && resp.edad > s.edad_max) return false;
      return !plazo(s.ficha).cerrada;
    });
    if (segun.length) {
      h += '<section><h3 class="bb-bloque segun">Según lo que hagas (para cualquiera)</h3><ul class="bb-lista">';
      segun.forEach(function (s) {
        var pl = plazo(s.ficha);
        h += '<li class="bb-res segun"><h3>' + enlaceFicha(s.ficha, s.nombre) + '</h3><p class="bb-plazo' + (pl.pronto ? " pronto" : "") + '">' +
          esc(pl.texto) + "</p><p>" + esc(s.condicion) + '.</p><p class="bb-legal">No es una comprobación oficial. Confírmalo en <a href="' +
          esc(s.organismo.url) + '" rel="noopener">' + esc(s.organismo.nombre) + "</a>.</p></li>";
      });
      h += "</ul></section>";
    }

    var no = r.no.filter(function (x) { return !plazo(x.ayuda.ficha).cerrada; });
    if (no.length) {
      h += '<details class="bb-no"><summary>Ver las que no encajan (' + no.length + ')</summary><ul class="bb-lista">' +
        no.map(function (x) { return tarjeta(x, "no"); }).join("") + "</ul></details>";
    }

    // Cerradas: las del buscador y las demás fichas de su zona con el plazo vencido.
    Object.keys(D.fichas).forEach(function (s) {
      var f = D.fichas[s];
      if (f.cierre && dias(f.cierre) < 0 && (f.territorio === com) && cerradas.indexOf(s) < 0) cerradas.push(s);
    });
    if (cerradas.length) {
      h += '<details class="bb-no"><summary>Con el plazo cerrado (' + cerradas.length + ')</summary><ul class="bb-cerradas">' +
        cerradas.map(function (s) { return "<li>" + enlaceFicha(s, (D.fichas[s] || {}).titulo || s) + " · " + esc(plazo(s).texto) + "</li>"; }).join("") +
        "</ul><p>No sabemos si volverán a convocarse: lo avisaremos si sale en el boletín oficial.</p></details>";
    }

    // Cobertura
    var est = AYUDAS.filter(function (a) { return a.ambito === "España"; }).length;
    var prop = com ? AYUDAS.filter(function (a) { return a.ambito === com; }).length +
      D.segun.filter(function (s) { return s.ambito === com; }).length : 0;
    h += '<section class="bb-cobertura"><h3>Lo que hemos revisado</h3><p>' + est + " ayudas estatales" +
      (com ? " y " + prop + " de " + esc(com) : "") + ", con sus requisitos sacados de la norma oficial. " +
      "Ninguna web tiene todas las ayudas: cada semana añadimos más.</p>";
    if (com && prop < 3) {
      var sede = D.sedes[com];
      h += "<p>De " + esc(com) + " todavía tenemos pocas. Puedes buscar todas las convocatorias abiertas en la " +
        '<a href="https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias" rel="noopener">Base de Datos Nacional de Subvenciones</a>' +
        (sede ? ' y en la <a href="' + esc(sede) + '" rel="noopener">web de tu comunidad</a>' : "") + ".</p>";
    }
    h += "</section>";

    if (D.telegram) {
      var tema = com || "tu comunidad";
      h += '<section class="bb-telegram"><h3>¿Quieres que te avisemos antes de que cierren?</h3>' +
        "<p>Únete a los avisos de Telegram y deja activos solo los temas «Toda España» y «" + esc(tema) +
        "». Te avisamos de las ayudas nuevas y 7 y 2 días antes de que acabe cada plazo. Gratis y sin pedir datos.</p>" +
        '<a class="bb-boton tg" href="' + esc(D.telegram + (com && D.temas && D.temas[com] ? "/" + D.temas[com] : "")) +
        '" rel="noopener">' + esc(com && D.temas && D.temas[com] ? "Ver los avisos de " + com + " en Telegram" : "Unirme a los avisos de Telegram") + "</a></section>";
    }

    h += '<div class="bb-acciones"><button type="button" class="bb-cambiar">Cambiar respuestas</button>' +
      '<button type="button" class="bb-reiniciar">Empezar de nuevo</button></div></div>';
    raiz.innerHTML = h;
    raiz.querySelector(".bb-cambiar").onclick = function () { atras(); };
    raiz.querySelectorAll(".bb-afinar").forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains("todas")) return empezarAfinar(quiza.map(function (x) { return x.ayuda; }));
        var id = b.getAttribute("data-id");
        empezarAfinar(AYUDAS.filter(function (a) { return a.id === id; }));
      };
    });
    raiz.querySelector(".bb-reiniciar").onclick = function () { afinar = null; resp = {}; historial = []; vistasSi = {}; paso(); };
    window.scrollTo(0, raiz.offsetTop - 12);
  }

  paso();
})();
