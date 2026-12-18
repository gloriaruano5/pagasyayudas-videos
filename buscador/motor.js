/* Buscador «Ayudas que encajan con tu situación» — motor.
 * Todo se calcula en el navegador: no se envía ni se guarda ningún dato.
 * Diseño acordado con Gloria el 17/12/2026: proyectos/buscador-y-telegram.md, sección 1.
 *
 * Lógica de tres valores por requisito: true (cumple) / false (no cumple) / null (no se sabe).
 *   ✅ «si»    = todos los requisitos se cumplen
 *   ⬜ «no»    = alguno no se cumple con seguridad
 *   🟡 «quiza» = el resto (falta un dato, «No lo sé», cerca de un límite o algo que hay que revisar)
 * «No lo sé» nunca descarta: siempre lleva a 🟡.
 */
(function (raiz) {
  "use strict";

  // ---------------------------------------------------------------- preguntas
  // tipo: una (una opción) · varias (casillas) · numero · tramos (ingresos: opciones creadas
  // a partir de los límites reales de las ayudas que quedan por comprobar).
  // depende: preguntas que deben estar contestadas antes (para que el orden tenga sentido).
  var COMUNIDADES = ["Andalucía", "Aragón", "Asturias", "Illes Balears", "Canarias", "Cantabria",
    "Castilla-La Mancha", "Castilla y León", "Cataluña", "Comunitat Valenciana", "Extremadura", "Galicia",
    "Comunidad de Madrid", "Región de Murcia", "Navarra", "País Vasco", "La Rioja", "Ceuta", "Melilla"];
  var SI_NO = [["si", "Sí"], ["no", "No"]];

  var PREGUNTAS = [
    { id: "comunidad", base: true, tipo: "una", texto: "¿En qué comunidad vives?",
      opciones: COMUNIDADES.map(function (c) { return [c, c]; }), sinNoSe: true },
    { id: "edad", base: true, tipo: "numero", texto: "¿Cuántos años tienes?", min: 0, max: 120 },
    { id: "situacion", base: true, tipo: "varias", texto: "¿Cuál es tu situación? Marca todas las que encajen.",
      opciones: [["asalariado", "Trabajo por cuenta ajena"], ["autonomo", "Trabajo como autónomo/a"],
        ["paro", "Estoy en paro"], ["pensionista", "Cobro una pensión"], ["estudiante", "Estudio"],
        ["otra", "Ninguna de estas"]] },
    { id: "pension", tipo: "varias", texto: "¿Qué pensión cobras? Marca todas las que cobres.",
      ayuda: "Las contributivas son las que se cobran por haber cotizado.",
      opciones: [["jubilacion", "Jubilación (contributiva)"], ["incapacidad", "Incapacidad permanente (contributiva)"],
        ["viudedad", "Viudedad (contributiva)"], ["nocontributiva", "No contributiva"], ["ninguna", "Ninguna"]] },
    { id: "ing_min", tipo: "tramos", depende: ["pension"],
      texto: "Sin contar tu pensión, ¿cuánto ingresas al año?",
      ayuda: "Cuentan el trabajo, los ahorros (intereses), los alquileres y las ganancias. La pensión que cobras no se cuenta." },
    { id: "conyuge", tipo: "una", texto: "¿Tienes cónyuge a tu cargo (que dependa económicamente de ti)?", opciones: SI_NO },
    { id: "residencia", tipo: "una", texto: "¿Cuántos años llevas viviendo legalmente en España?",
      opciones: [["menos1", "Menos de 1 año"], ["1a4", "De 1 a 4 años"], ["5a9", "De 5 a 9 años"], ["10mas", "10 años o más"]] },
    { id: "ing_pnc", tipo: "tramos", texto: "¿Cuánto ingresas al año por tu cuenta (sin contar la pensión no contributiva)?",
      ayuda: "Cuenta todo lo tuyo: trabajo, otras pensiones (también la de viudedad), intereses, alquileres…" },
    { id: "solo", tipo: "una", texto: "¿Vives sin nadie más en casa?",
      ayuda: "Si convives con familia, se suman también sus ingresos.", opciones: SI_NO },
    { id: "discapacidad", tipo: "una", texto: "¿Tienes reconocido un grado de discapacidad?",
      opciones: [["no", "No, o menos del 33 %"], ["33a64", "Del 33 % al 64 %"], ["65mas", "Del 65 % o más"]] },
    { id: "cotizado6", tipo: "una", texto: "En los últimos 6 años, ¿cuántos días has trabajado cotizando?",
      ayuda: "Lo ves en tu informe de vida laboral (Seguridad Social). 360 días son unos 12 meses.",
      opciones: [["menos90", "Menos de 90 días"], ["90a359", "De 90 a 359 días"], ["360mas", "360 días o más"]] },
    { id: "agotado", tipo: "una", texto: "¿Has agotado ya el paro (la prestación contributiva)?", opciones: SI_NO },
    { id: "desempleo6", tipo: "una", texto: "En toda tu vida laboral, ¿has cotizado por desempleo al menos 6 años?",
      ayuda: "Cuentan los periodos trabajados por cuenta ajena.", opciones: SI_NO },
    { id: "reqjub", tipo: "una", depende: ["desempleo6"],
      texto: "¿Cumples los requisitos para cobrar una pensión de jubilación, salvo la edad?",
      ayuda: "Sobre todo, los años cotizados que se exigen para jubilarse. Si no lo sabes, marca «No lo sé».",
      opciones: SI_NO },
    { id: "rentas75", tipo: "una", texto: "El mes pasado, ¿tus ingresos propios superaron el 75 % del salario mínimo (sin contar pagas extra)?",
      ayuda: "Cuentan las rentas de cualquier tipo: trabajo, intereses, alquileres… Solo las tuyas.",
      opciones: SI_NO },
    { id: "salario", tipo: "tramos", texto: "¿Cuánto cobras al año de salario bruto (antes de impuestos)?",
      ayuda: "El total de tus nóminas de un año, antes de retenciones." },
    { id: "bebe", tipo: "una", texto: "¿Esperas un hijo, o has tenido o adoptado uno en los últimos 12 meses?", opciones: SI_NO },
    { id: "hijos", tipo: "una", texto: "¿Cuántos hijos tienes a tu cargo?",
      opciones: [["0", "Ninguno"], ["1", "1"], ["2", "2"], ["3", "3 o más"]] },
    { id: "menor3", tipo: "una", depende: ["hijos"], texto: "¿Tienes algún hijo menor de 3 años?", opciones: SI_NO },
    { id: "madre", tipo: "una", depende: ["hijos"], texto: "Respecto a tus hijos, ¿eres la madre?",
      opciones: [["si", "Sí, soy la madre"], ["no", "No (padre, tutor u otra persona)"]] },
    { id: "fnumerosa", tipo: "una", texto: "¿Tenéis título de familia numerosa?",
      opciones: [["general", "Sí, de categoría general"], ["especial", "Sí, de categoría especial"], ["no", "No"]] },
    { id: "monoparental", tipo: "una", depende: ["hijos"], texto: "¿Crías a tus hijos sin otro progenitor (familia monoparental)?",
      opciones: SI_NO },
    { id: "grave", tipo: "una", depende: ["hijos"], texto: "¿Tienes un hijo o hija menor de 23 años con cáncer u otra enfermedad grave que necesite cuidado continuo?",
      opciones: SI_NO },
    { id: "duelo", tipo: "una", texto: "¿Ha fallecido un familiar tuyo en las últimas 4 semanas?", opciones: SI_NO },
    { id: "mutualidad", tipo: "una", depende: ["pension"], texto: "¿Cotizaste a una mutualidad laboral antes de 1979?",
      ayuda: "Era habitual en quienes empezaron a trabajar antes de 1979.", opciones: SI_NO },
    { id: "renta_irpf", tipo: "tramos", texto: "En tu última declaración de la renta, ¿cuánta renta declaraste?",
      ayuda: "Es la suma de ingresos de tu declaración (base imponible). Si hicisteis declaración conjunta, la de la familia." },
    { id: "conjunta", tipo: "una", depende: ["renta_irpf"], texto: "¿Hicisteis la declaración de la renta conjunta?", opciones: SI_NO },
    { id: "empadronado5", tipo: "una", texto: "¿Has estado empadronado/a en tu comunidad al menos 5 años de los últimos 10?", opciones: SI_NO },
    { id: "alquiler", tipo: "una", texto: "¿Vives de alquiler (vivienda o habitación)?", opciones: SI_NO },
    { id: "carne", tipo: "una", texto: "¿Te has sacado (o te vas a sacar) el carné de coche (B) entre el 1 de octubre y el 31 de diciembre de 2026?", opciones: SI_NO },
    { id: "unibeca_cat", tipo: "una", texto: "¿Estudias en una universidad catalana y tuviste beca general o beca Equidad en el curso 2025-2026?", opciones: SI_NO },
    { id: "convaleciente", tipo: "una", depende: ["hijos"], texto: "¿Algún hijo estudiante necesita clases en casa durante más de un mes por enfermedad?", opciones: SI_NO },
    { id: "inaem", tipo: "una", texto: "¿Haces o vas a hacer un curso de formación del INAEM?", opciones: SI_NO }
  ];
  var PORID = {};
  PREGUNTAS.forEach(function (p) { PORID[p.id] = p; });

  // ---------------------------------------------------------------- evaluación
  var NOSE = "nose";

  function valor(resp, q) {
    var v = resp[q];
    return (v === undefined || v === NOSE) ? null : v;
  }

  // Un requisito: { q, op, val, texto, fuente } o compuesto { alguno: [...] } / { todos: [...] }.
  // «siNo»: "revisar" → si no se cumple, no descarta (🟡 con su texto).
  // «revisar»: línea fija que siempre deja la ayuda en 🟡 (algo que solo puede comprobar el organismo).
  function cumple(r, resp) {
    if (r.alguno) {
      var hay = false;
      for (var i = 0; i < r.alguno.length; i++) {
        var c = cumple(r.alguno[i], resp);
        if (c === true) return true;
        if (c === null) hay = true;
      }
      return hay ? null : false;
    }
    if (r.todos) {
      var dudas = false;
      for (var j = 0; j < r.todos.length; j++) {
        var d = cumple(r.todos[j], resp);
        if (d === false) return false;
        if (d === null) dudas = true;
      }
      return dudas ? null : true;
    }
    if (r.revisar) return null;
    var v = valor(resp, r.q);
    if (v === null) return null;
    switch (r.op) {
      case "es": return r.val.indexOf(v) >= 0;
      case "incluye": // respuesta de casillas: basta una
        return v.some(function (x) { return r.val.indexOf(x) >= 0; });
      case "min": return Number(v) >= r.val;
      case "max": return Number(v) <= r.val;
      case "entre": // números con zona dudosa: [seguro_si_hasta, seguro_no_desde]
        if (Number(v) <= r.val[0]) return true;
        if (Number(v) >= r.val[1]) return false;
        return null;
      case "menor": // tramo de ingresos [desde, hasta) frente a un límite: menos de val
        return tramo(v, r.val);
      case "menor_segun": // límite que depende de otra respuesta: { q2, por: {si: L1, no: L2} }
        var otra = valor(resp, r.q2);
        if (otra !== null) return tramo(v, r.por[otra]);
        var a = tramo(v, Math.min(r.por.si, r.por.no)), b = tramo(v, Math.max(r.por.si, r.por.no));
        return a === true ? true : (b === false ? false : null);
    }
    throw new Error("operación desconocida: " + r.op);
  }

  // tramo = [desde, hasta] (hasta = null si no tiene techo). ¿Es menor que el límite?
  // Con límites «hasta» (incl) los tramos son (desde, hasta]; si no, [desde, hasta). En los dos casos
  // un tramo construido con el mismo límite queda entero a un lado: nunca se parte.
  function tramo(t, limite) {
    if (t[1] !== null && t[1] <= limite) return true;
    if (t[0] >= limite) return false;
    return null;
  }

  function preguntasDe(r, acc) {
    acc = acc || [];
    if (r.alguno) r.alguno.forEach(function (x) { preguntasDe(x, acc); });
    else if (r.todos) r.todos.forEach(function (x) { preguntasDe(x, acc); });
    else if (r.q) { acc.push(r.q); if (r.q2) acc.push(r.q2); }
    return acc;
  }

  // Preguntas que de verdad pueden aclarar un requisito dudoso ahora mismo.
  function utiles(r, resp) {
    if (r.alguno || r.todos) return preguntasDe(r);
    if (r.op === "menor_segun") return valor(resp, r.q) === null ? [r.q] : [r.q2];
    return [r.q];
  }

  function enAmbito(a, resp) {
    if (a.ambito === "España") return true;
    var c = valor(resp, "comunidad");
    return c === null ? null : c === a.ambito;
  }

  function evaluar(a, resp) {
    var lineas = [], estado = "si";
    var amb = enAmbito(a, resp);
    if (amb === false) return { estado: "fuera", lineas: [] };
    if (amb === null) estado = "quiza";
    a.requisitos.forEach(function (r) {
      var c = cumple(r, resp);
      var linea = { ok: c, texto: r.texto, fuente: r.fuente };
      if (r.revisar) { linea.texto = r.revisar; linea.revisar = true; }
      if (c === false && r.siNo === "revisar") { linea.ok = null; linea.texto = r.textoNo || r.texto; }
      lineas.push(linea);
      if (linea.ok === false) estado = "no";
      else if (linea.ok === null && estado !== "no") estado = "quiza";
    });
    return { estado: estado, lineas: lineas };
  }

  // Respuestas que se deducen de otras: quien no marca «Cobro una pensión» no cobra ninguna,
  // y no se le pregunta cuál.
  function completar(resp) {
    var c = {};
    Object.keys(resp).forEach(function (k) { c[k] = resp[k]; });
    if (c.pension === undefined && Array.isArray(c.situacion) && c.situacion.indexOf("pensionista") < 0) c.pension = ["ninguna"];
    if (c.hijos === "0") ["menor3", "monoparental", "grave", "convaleciente"].forEach(function (q) {
      if (c[q] === undefined) c[q] = "no";
    });
    return c;
  }

  function evaluarTodas(ayudas, resp) {
    resp = completar(resp);
    return ayudas.map(function (a) { return { ayuda: a, r: evaluar(a, resp) }; });
  }

  // ---------------------------------------------------------------- cuestionario adaptativo
  // Una pregunta «decide» una ayuda si la ayuda no está descartada ni fuera de su comunidad, y algún
  // requisito todavía dudoso depende de esa pregunta sin contestar.
  function decide(ayudas, resp) {
    var cuenta = {};
    evaluarTodas(ayudas, resp).forEach(function (x) {
      if (x.r.estado === "no" || x.r.estado === "fuera" || x.r.estado === "si") return;
      var vistas = {};
      x.ayuda.requisitos.forEach(function (r) {
        if (cumple(r, resp) !== null || r.revisar) return;
        utiles(r, resp).forEach(function (q) {
          if (resp[q] === undefined && !vistas[q]) { vistas[q] = 1; cuenta[q] = (cuenta[q] || 0) + 1; }
        });
      });
    });
    return cuenta;
  }

  function siguiente(ayudas, resp) {
    resp = completar(resp);
    for (var i = 0; i < PREGUNTAS.length; i++) {
      if (PREGUNTAS[i].base && resp[PREGUNTAS[i].id] === undefined) return { pregunta: PREGUNTAS[i], decide: null };
    }
    var cuenta = decide(ayudas, resp), mejor = null;
    PREGUNTAS.forEach(function (p, i) {
      if (!cuenta[p.id]) return;
      if ((p.depende || []).some(function (d) { return resp[d] === undefined && cuenta[d]; })) return;
      if (!mejor || cuenta[p.id] > cuenta[mejor.id] || (cuenta[p.id] === cuenta[mejor.id] && i < mejor.i))
        mejor = { id: p.id, i: i };
    });
    return mejor ? { pregunta: PORID[mejor.id], decide: cuenta[mejor.id], pendientes: Object.keys(cuenta).length } : null;
  }

  // «Afinar» desde los resultados: preguntas sin contestar o contestadas con «No lo sé» que pueden
  // aclarar algún requisito dudoso de estas ayudas. En el orden del cuestionario, sin saltarse
  // las preguntas de las que dependen.
  function pendientes(lista, resp) {
    resp = completar(resp);
    var marca = {};
    function sinDato(q) { return resp[q] === undefined || resp[q] === NOSE; }
    lista.forEach(function (a) {
      var r = evaluar(a, resp);
      if (r.estado !== "quiza") return;
      if (enAmbito(a, resp) === null) marca.comunidad = 1;
      a.requisitos.forEach(function (req) {
        if (req.revisar || cumple(req, resp) !== null) return;
        utiles(req, resp).forEach(function (q) { if (sinDato(q)) marca[q] = 1; });
      });
    });
    var orden = [];
    PREGUNTAS.forEach(function (p) {
      if (!marca[p.id]) return;
      (p.depende || []).forEach(function (d) { if (sinDato(d) && orden.indexOf(d) < 0) orden.push(d); });
      if (orden.indexOf(p.id) < 0) orden.push(p.id);
    });
    return orden;
  }

  // Tramos de ingresos: límites reales de las ayudas que aún dependen de esa pregunta.
  function tramos(ayudas, resp, q) {
    resp = completar(resp);
    var lims = {}, incl = false;
    evaluarTodas(ayudas, resp).forEach(function (x) {
      if (x.r.estado === "no" || x.r.estado === "fuera") return;
      (function mirar(rs) {
        rs.forEach(function (r) {
          if (r.alguno) return mirar(r.alguno);
          if (r.todos) return mirar(r.todos);
          if (r.q !== q) return;
          if (r.incl) incl = true;
          if (r.op === "menor") lims[r.val] = 1;
          if (r.op === "menor_segun") { lims[r.por.si] = 1; lims[r.por.no] = 1; }
        });
      })(x.ayuda.requisitos);
    });
    var l = Object.keys(lims).map(Number).sort(function (a, b) { return a - b; });
    var t = [], desde = 0;
    l.forEach(function (lim) { t.push([desde, lim, incl]); desde = lim; });
    t.push([desde, null, incl]);
    return t;
  }

  function euros(n) {
    var s = Math.round(n * 100) / 100, ent = Math.floor(s), dec = Math.round((s - ent) * 100);
    var e = String(ent).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (dec ? e + "," + (dec < 10 ? "0" : "") + dec : e) + "\u00a0€";
  }

  function nombreTramo(t) {
    if (t[2]) { // límites «hasta»
      if (t[0] === 0 && t[1] !== null) return "Hasta " + euros(t[1]);
      if (t[1] === null) return "Más de " + euros(t[0]);
      return "Más de " + euros(t[0]) + " y hasta " + euros(t[1]);
    }
    if (t[0] === 0 && t[1] !== null) return "Menos de " + euros(t[1]);
    if (t[1] === null) return euros(t[0]) + " o más";
    return "De " + euros(t[0]) + " a menos de " + euros(t[1]);
  }

  // Resumen para la barra y los resultados.
  function resumen(ayudas, resp) {
    var r = { si: [], quiza: [], no: [] };
    evaluarTodas(ayudas, resp).forEach(function (x) {
      if (x.r.estado !== "fuera") r[x.r.estado].push(x);
    });
    return r;
  }

  var API = { PREGUNTAS: PREGUNTAS, PORID: PORID, COMUNIDADES: COMUNIDADES, NOSE: NOSE,
    evaluar: evaluar, evaluarTodas: evaluarTodas, pendientes: pendientes, siguiente: siguiente, tramos: tramos,
    nombreTramo: nombreTramo, euros: euros, resumen: resumen, cumple: cumple, completar: completar };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else raiz.Buscador = API;
})(this);
