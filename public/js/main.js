"use strict";

/**
 * KOA HUB — comportamiento de la página.
 *
 * - Idioma (es / en / ja): textos en js/i18n.js, marcados en el HTML con
 *   data-i18n, data-i18n-html y data-i18n-attr.
 * - Tema claro/oscuro, con favicon y logotipos que siguen al tema.
 * - Tarjetas de las fuerzas, revelado, paralaje y órbita ligada al scroll.
 *
 * Ruta prevista, aún no publicada: /sports/. KOA WELLNESS vive en /wellness/ (mismo dominio).
 * KOA eSPORTS vive en /esports/ (mismo dominio). KOA XHOCK (/tickets/) se retiró el 29-nov-2026.
 */

const IDIOMAS = ["es", "en", "ja"];
let idiomaActual = "es";

/**
 * Devuelve el texto de una clave en el idioma actual (o en español).
 * @param {string} clave Clave del diccionario.
 * @returns {string}
 */
function t(clave) {
  const diccionario = window.KOA_I18N || {};
  const actual = diccionario[idiomaActual] || {};
  const base = diccionario.es || {};

  if (actual[clave] !== undefined) {
    return actual[clave];
  }

  return base[clave] !== undefined ? base[clave] : clave;
}

/**
 * Indica si una clave existe en el diccionario (en el idioma actual o en es).
 * @param {string} clave Clave del diccionario.
 * @returns {boolean}
 */
function tieneTexto(clave) {
  const diccionario = window.KOA_I18N || {};
  return Boolean(
    (diccionario[idiomaActual] && diccionario[idiomaActual][clave] !== undefined) ||
    (diccionario.es && diccionario.es[clave] !== undefined)
  );
}

/**
 * Configuración centralizada de las fuerzas de KOA.
 * Los textos son claves de js/i18n.js; los nombres de marca no se traducen.
 */
const RAMAS = [
  {
    id: "rama-esports",
    numero: "01",
    tema: "esports",
    nombre: "KOA eSPORTS",
    descripcion: "unit.esports.desc",
    frase: { texto: "Play. Compete. Belong.", clave: null, idioma: "en" },
    etiquetas: ["tag.community", "tag.tournaments", "tag.competition"],
    enlaceExterno: {
      texto: "link.esports",
      aria: "link.esports.aria",
      url: "/esports/"
    }
    // Pendiente: Equipo representativo de KOA eSPORTS.
  },
  {
    id: "rama-sports",
    numero: "02",
    tema: "sports",
    nombre: "KOA SPORTS",
    descripcion: "unit.sports.desc",
    frase: { texto: "Tú después de tu límite.", clave: "claim.sports", idioma: null },
    etiquetas: ["tag.performance", "tag.discipline", "tag.team"]
    // Pendiente: KOA Fútbol (disciplina de KOA SPORTS).
  },
  {
    id: "rama-wellness",
    numero: "03",
    tema: "wellness",
    nombre: "KOA WELLNESS",
    descripcion: "unit.wellness.desc",
    frase: { texto: "Become More of You.", clave: null, idioma: "en" },
    etiquetas: ["tag.wellbeing", "tag.presence", "tag.transformation"],
    enlaceExterno: {
      texto: "link.wellness",
      aria: "link.wellness.aria",
      url: "/wellness/"
    }
  }
];

/**
 * Crea un elemento con texto traducible.
 * @param {string} etiqueta Nombre de la etiqueta HTML.
 * @param {string} clase Clase CSS.
 * @param {string} clave Clave de i18n.
 * @returns {HTMLElement}
 */
function crearTexto(etiqueta, clase, clave) {
  const elemento = document.createElement(etiqueta);
  elemento.className = clase;
  elemento.setAttribute("data-i18n", clave);
  elemento.textContent = t(clave);
  return elemento;
}

/**
 * Crea las etiquetas de enfoque de una rama.
 * @param {string[]} claves Claves de i18n de las etiquetas.
 * @returns {HTMLUListElement}
 */
function crearEtiquetas(claves) {
  const lista = document.createElement("ul");
  lista.className = "unit-card__tags";

  claves.forEach(function (clave) {
    const elemento = document.createElement("li");
    elemento.setAttribute("data-i18n", clave);
    elemento.textContent = t(clave);
    lista.appendChild(elemento);
  });

  return lista;
}

/**
 * Crea el bloque semántico de una rama (dentro de una columna Bootstrap).
 * @param {object} rama Datos de la rama.
 * @returns {HTMLElement}
 */
function crearRama(rama) {
  const columna = document.createElement("div");
  columna.className = "col";

  const articulo = document.createElement("article");
  articulo.className = "unit-card unit-card--" + rama.tema + " h-100";
  articulo.id = rama.id;
  articulo.setAttribute("aria-labelledby", rama.id + "-titulo");

  const cabecera = document.createElement("div");
  cabecera.className = "unit-card__top";

  const numero = document.createElement("span");
  numero.className = "unit-card__index";
  numero.setAttribute("aria-hidden", "true");
  numero.textContent = rama.numero;
  cabecera.appendChild(numero);

  const titulo = document.createElement("h3");
  titulo.className = "unit-card__title";
  titulo.id = rama.id + "-titulo";
  titulo.textContent = rama.nombre;

  const descripcion = crearTexto("p", "unit-card__desc", rama.descripcion);

  const frase = document.createElement("p");
  frase.className = "unit-card__claim";
  const enfasis = document.createElement("em");

  if (rama.frase.clave) {
    enfasis.setAttribute("data-i18n", rama.frase.clave);
    enfasis.setAttribute("data-i18n-setlang", "");
    enfasis.textContent = t(rama.frase.clave);
  } else {
    frase.lang = rama.frase.idioma;
    enfasis.textContent = rama.frase.texto;
  }

  frase.appendChild(enfasis);

  articulo.appendChild(cabecera);
  articulo.appendChild(titulo);
  articulo.appendChild(descripcion);
  articulo.appendChild(frase);

  if (rama.etiquetas && rama.etiquetas.length > 0) {
    articulo.appendChild(crearEtiquetas(rama.etiquetas));
  }

  const acciones = document.createElement("div");
  acciones.className = "unit-card__actions";

  if (rama.enlaceExterno) {
    const externo = document.createElement("a");
    externo.className = "unit-card__external";
    externo.href = rama.enlaceExterno.url;
    externo.target = "_blank";
    externo.rel = "noopener noreferrer";
    externo.setAttribute("data-i18n-attr", "aria-label:" + rama.enlaceExterno.aria);
    externo.setAttribute("aria-label", t(rama.enlaceExterno.aria));

    const externoTexto = document.createElement("span");
    externoTexto.setAttribute("data-i18n", rama.enlaceExterno.texto);
    externoTexto.textContent = t(rama.enlaceExterno.texto);

    const externoFlecha = document.createElement("span");
    externoFlecha.setAttribute("aria-hidden", "true");
    externoFlecha.textContent = "\u2197";

    externo.appendChild(externoTexto);
    externo.appendChild(document.createTextNode(" "));
    externo.appendChild(externoFlecha);
    acciones.appendChild(externo);
  }

  const acceso = document.createElement("a");
  acceso.className = "unit-card__cta";
  acceso.href = "#detalle-" + rama.tema;
  acceso.setAttribute("data-rama-nombre", rama.nombre);

  const accesoTexto = document.createElement("span");
  accesoTexto.setAttribute("data-i18n", "unit.explore");
  accesoTexto.textContent = t("unit.explore");

  const accesoFlecha = document.createElement("span");
  accesoFlecha.className = "unit-card__cta-arrow";
  accesoFlecha.setAttribute("aria-hidden", "true");
  accesoFlecha.textContent = "\u2197";

  acceso.appendChild(accesoTexto);
  acceso.appendChild(accesoFlecha);
  acciones.appendChild(acceso);
  articulo.appendChild(acciones);
  columna.appendChild(articulo);

  return columna;
}

/**
 * Genera y añade las ramas dentro de su contenedor.
 */
function renderizarRamas() {
  const contenedor = document.getElementById("fuerzas-lista");

  if (!contenedor) {
    return;
  }

  const fragmento = document.createDocumentFragment();

  RAMAS.forEach(function (rama) {
    fragmento.appendChild(crearRama(rama));
  });

  contenedor.appendChild(fragmento);
}

/**
 * Escribe el año actual en el pie de página.
 */
function actualizarAnio() {
  const anio = document.getElementById("anio-actual");

  if (!anio) {
    return;
  }

  anio.textContent = String(new Date().getFullYear());
}

/* ------------------------------------------------------------------ */
/* Idioma                                                              */
/* ------------------------------------------------------------------ */

/**
 * Elige el idioma inicial: el guardado, o el del navegador si es ja/en.
 * @returns {"es"|"en"|"ja"}
 */
function detectarIdioma() {
  try {
    const guardado = localStorage.getItem("koa-lang");

    if (IDIOMAS.indexOf(guardado) !== -1) {
      return guardado;
    }
  } catch (error) {
    /* Sin almacenamiento: se usa el idioma del navegador. */
  }

  const navegador = String(navigator.language || "es").toLowerCase();

  if (navegador.indexOf("ja") === 0) {
    return "ja";
  }

  if (navegador.indexOf("en") === 0) {
    return "en";
  }

  return "es";
}

/**
 * Aplica el idioma a todos los textos marcados de la página.
 * @param {"es"|"en"|"ja"} idioma Idioma que se va a mostrar.
 * @param {boolean} persistir Indica si debe guardarse en localStorage.
 */
function aplicarIdioma(idioma, persistir) {
  idiomaActual = IDIOMAS.indexOf(idioma) !== -1 ? idioma : "es";
  document.documentElement.setAttribute("lang", idiomaActual);

  if (persistir) {
    try {
      localStorage.setItem("koa-lang", idiomaActual);
    } catch (error) {
      /* El idioma sigue funcionando aunque no se pueda guardar. */
    }
  }

  document.querySelectorAll("[data-i18n]").forEach(function (elemento) {
    const clave = elemento.getAttribute("data-i18n");

    /* Sin traducción disponible se conserva el texto que ya trae el HTML. */
    if (tieneTexto(clave)) {
      elemento.textContent = t(clave);
    }
  });

  document.querySelectorAll("[data-i18n-html]").forEach(function (elemento) {
    elemento.innerHTML = t(elemento.getAttribute("data-i18n-html"));
  });

  document.querySelectorAll("[data-i18n-attr]").forEach(function (elemento) {
    elemento
      .getAttribute("data-i18n-attr")
      .split(";")
      .forEach(function (par) {
        const partes = par.split(":");

        if (partes.length === 2) {
          elemento.setAttribute(partes[0].trim(), t(partes[1].trim()));
        }
      });
  });

  document.querySelectorAll("[data-i18n-setlang]").forEach(function (elemento) {
    elemento.setAttribute("lang", idiomaActual);
  });

  document.querySelectorAll("[data-rama-nombre]").forEach(function (enlace) {
    enlace.setAttribute(
      "aria-label",
      t("unit.exploreAria").replace("{name}", enlace.getAttribute("data-rama-nombre"))
    );
  });

  document.title = t("meta.title");

  const descripcion = document.querySelector('meta[name="description"]');

  if (descripcion) {
    descripcion.setAttribute("content", t("meta.desc"));
  }

  document.querySelectorAll(".lang-switch__btn").forEach(function (boton) {
    boton.setAttribute(
      "aria-pressed",
      boton.getAttribute("data-lang") === idiomaActual ? "true" : "false"
    );
  });

  actualizarBotonTema();
}

/**
 * Inicializa el selector de idioma.
 */
function iniciarIdioma() {
  document.querySelectorAll(".lang-switch__btn").forEach(function (boton) {
    boton.addEventListener("click", function () {
      aplicarIdioma(boton.getAttribute("data-lang"), true);
    });
  });

  aplicarIdioma(detectarIdioma(), false);
}

/* ------------------------------------------------------------------ */
/* Tema                                                                */
/* ------------------------------------------------------------------ */

/**
 * Actualiza el texto y la etiqueta del botón de tema según tema e idioma.
 */
function actualizarBotonTema() {
  const boton = document.getElementById("theme-toggle");

  if (!boton) {
    return;
  }

  const esClaro = document.documentElement.getAttribute("data-theme") === "light";
  const etiqueta = boton.querySelector(".theme-toggle__label");

  boton.setAttribute(
    "aria-label",
    t(esClaro ? "theme.ariaToDark" : "theme.ariaToLight")
  );

  if (etiqueta) {
    etiqueta.textContent = t(esClaro ? "theme.toDark" : "theme.toLight");
  }
}

/**
 * Cambia los favicons al del tema. Se reemplaza el nodo <link> porque algunos
 * navegadores no repintan el icono si solo cambia el atributo href.
 * @param {boolean} esClaro Indica si el tema es el claro.
 */
function actualizarFavicon(esClaro) {
  document
    .querySelectorAll('link[rel="icon"][data-light][data-dark]')
    .forEach(function (enlace) {
      const destino = enlace.getAttribute(esClaro ? "data-light" : "data-dark");

      if (enlace.getAttribute("href") === destino) {
        return;
      }

      const nuevo = enlace.cloneNode(false);
      nuevo.setAttribute("href", destino);
      enlace.parentNode.replaceChild(nuevo, enlace);
    });
}

/**
 * Aplica el tema visual, actualiza logotipos, favicon y color del navegador.
 * @param {"light"|"dark"} tema Tema que se va a aplicar.
 * @param {boolean} persistir Indica si debe guardarse en localStorage.
 */
function aplicarTema(tema, persistir) {
  const esClaro = tema === "light";

  document.documentElement.setAttribute("data-theme", esClaro ? "light" : "dark");

  if (persistir) {
    try {
      localStorage.setItem("koa-theme", esClaro ? "light" : "dark");
    } catch (error) {
      /* El tema sigue funcionando aunque no se pueda guardar. */
    }
  }

  document
    .querySelectorAll("[data-logo-dark][data-logo-light]")
    .forEach(function (logo) {
      const destino = esClaro
        ? logo.getAttribute("data-logo-light")
        : logo.getAttribute("data-logo-dark");

      if (destino && logo.getAttribute("src") !== destino) {
        logo.setAttribute("src", destino);
      }
    });

  actualizarFavicon(esClaro);
  actualizarBotonTema();

  const meta = document.querySelector('meta[name="theme-color"]');

  if (meta) {
    meta.setAttribute("content", esClaro ? "#f6f4f5" : "#050503");
  }
}

/**
 * Inicializa el botón de cambio de tema.
 */
function iniciarTema() {
  const boton = document.getElementById("theme-toggle");
  const actual =
    document.documentElement.getAttribute("data-theme") === "light"
      ? "light"
      : "dark";

  aplicarTema(actual, false);

  if (!boton) {
    return;
  }

  boton.addEventListener("click", function () {
    const siguiente =
      document.documentElement.getAttribute("data-theme") === "light"
        ? "dark"
        : "light";

    aplicarTema(siguiente, true);
  });
}

/**
 * Entrada de los bloques al bajar. En navegadores con líneas de tiempo de
 * scroll (Chrome, Edge, Safari 26) la anima el CSS (`animation-timeline: view()`)
 * fuera del hilo principal y es reversible; no hace falta JS por cada scroll.
 * En los demás se usa un IntersectionObserver que revela cada bloque una vez.
 */
function iniciarEntrada() {
  const selector =
    ".pillar, .unit-card, .branch, .value, .channel, .cta, .contact__intro, .section__head, .philosophy__head";
  const elementos = Array.prototype.slice.call(
    document.querySelectorAll(selector)
  );

  if (elementos.length === 0) {
    return;
  }

  const nativo =
    window.CSS && CSS.supports && CSS.supports("animation-timeline: view()");

  elementos.forEach(function (elemento, indice) {
    elemento.classList.add("reveal");
    // Alterna el lado de entrada para que las columnas no lleguen todas igual.
    elemento.style.setProperty("--enter-dir", indice % 2 === 0 ? "1" : "-1");
  });

  if (nativo || !("IntersectionObserver" in window)) {
    if (!nativo) {
      elementos.forEach(function (elemento) {
        elemento.classList.add("is-visible");
      });
    }
    return;
  }

  const observador = new IntersectionObserver(
    function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("is-visible");
          observador.unobserve(entrada.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
  );

  elementos.forEach(function (elemento) {
    observador.observe(elemento);
  });
}

/** Ajuste opcional del giro de la órbita (lo define iniciarRecorridoOrbita). */
let ajusteGiro = null;

/**
 * Hace girar las etiquetas de las ramas alrededor del núcleo y rueda la
 * esfera. El giro sigue al scroll: cada píxel que se baja o se sube suma o
 * resta grados (con un poco de inercia), así que al detenerse el scroll la
 * órbita se frena. Además hay una deriva lenta y un impulso con el cursor.
 */
function iniciarOrbita() {
  const orbita = document.querySelector(".orbit");

  if (!orbita) {
    return;
  }

  const GRADOS_POR_PIXEL = 0.6;
  const DERIVA_GRADOS_POR_SEGUNDO = 360 / 70;

  const movimientoReducido = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  let deriva = 0;
  let giroScroll = 0;
  let objetivoScroll = 0;
  let scrollAnterior = window.scrollY;
  let impulso = 0;
  let ultimo = null;
  let visible = true;
  let cuadro = 0;
  let puntero = false;

  function pintar() {
    const giro = deriva + giroScroll;
    // El recorrido con el scroll (iniciarRecorridoOrbita) puede alinear la rama
    // de la sección activa arriba de la esfera.
    orbita.style.setProperty(
      "--orbit-spin",
      (ajusteGiro ? ajusteGiro(giro) : giro).toFixed(2) + "deg"
    );
  }

  function animar(ahora) {
    if (ultimo === null) {
      ultimo = ahora;
    }

    const delta = Math.min(0.064, (ahora - ultimo) / 1000);
    ultimo = ahora;

    // Con movimiento reducido solo gira cuando la persona hace scroll.
    if (!movimientoReducido.matches) {
      impulso += ((puntero ? 1 : 0) - impulso) * Math.min(1, delta * 4);
      deriva =
        (deriva + DERIVA_GRADOS_POR_SEGUNDO * (1 + impulso * 6) * delta) % 360;
    }
    giroScroll += (objetivoScroll - giroScroll) * Math.min(1, delta * 9);

    pintar();

    if (visible) {
      cuadro = window.requestAnimationFrame(animar);
    }
  }

  function arrancar() {
    if (!cuadro) {
      ultimo = null;
      giroScroll = objetivoScroll;
      cuadro = window.requestAnimationFrame(animar);
    }
  }

  function detener() {
    if (cuadro) {
      window.cancelAnimationFrame(cuadro);
      cuadro = 0;
    }

    ultimo = null;
  }

  window.addEventListener(
    "scroll",
    function () {
      const y = window.scrollY;
      objetivoScroll += (y - scrollAnterior) * GRADOS_POR_PIXEL;
      scrollAnterior = y;
    },
    { passive: true }
  );

  if (window.matchMedia("(hover: hover)").matches) {
    orbita.addEventListener("pointerenter", function () {
      puntero = true;
    });

    orbita.addEventListener("pointerleave", function () {
      puntero = false;
    });
  }

  const observador = new IntersectionObserver(
    function (entradas) {
      entradas.forEach(function (entrada) {
        visible = entrada.isIntersecting;

        if (visible) {
          arrancar();
        } else {
          detener();
        }
      });
    },
    { threshold: 0 }
  );

  observador.observe(orbita);

  arrancar();
}

/**
 * Recorrido de la esfera con el scroll (escritorio, sin movimiento reducido).
 *
 * La órbita del hero pasa a una capa fija detrás del contenido (encima de los
 * fondos de las secciones y debajo de sus contenedores) y viaja entre
 * «paradas» mientras se baja:
 *   hero → asoma grande por la derecha (Ecosistema) → asoma por la izquierda
 *   (Fuerzas) → se posa en la columna de cada fuerza (eSPORTS, SPORTS, WELLNESS)
 *   con su rama arriba y resaltada → asoma desde abajo (Filosofía) → se posa
 *   junto a «KOA es tu casa» (Contacto).
 * Las paradas se calculan con la maqueta real en cada cuadro (huecos vacíos
 * de la página), así que no tapa texto ni depende del idioma o del alto de cada
 * sección. Al subir hace el camino de regreso. En móvil y con movimiento
 * reducido la esfera se queda quieta en el hero, como antes.
 */
function iniciarRecorridoOrbita() {
  const orbita = document.querySelector(".hero__visual .orbit");
  const visual = orbita && orbita.parentElement;

  if (!orbita || !window.requestAnimationFrame) {
    return;
  }

  const escritorio = window.matchMedia("(min-width: 992px)");
  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Ángulo de cada rama en la órbita (orbit__orbit--1/2/3 en el CSS).
  const ANGULO_RAMA = [0, 120, 240];

  let escenario = null;
  let hueco = null;
  let paradas = [];
  let base = 1;
  let actual = null;
  let cuadro = 0;
  let alineacion = { peso: 0, angulo: 0 };

  const suave = (t) => t * t * (3 - 2 * t);
  const mezclar = (a, b, t) => a + (b - a) * t;

  function crearHueco(clase) {
    const div = document.createElement("div");
    div.className = "orb-slot " + clase;
    div.setAttribute("aria-hidden", "true");
    return div;
  }

  /* Destinos: devuelven {x, y, s, tags} en píxeles del viewport. */
  function enHueco(el, rama) {
    return function () {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / base, tags: 1, rama: rama };
    };
  }

  function asomar(lado, el, escala) {
    return function () {
      const r = el.getBoundingClientRect();
      const ancho = document.documentElement.clientWidth;
      const d = base * escala;
      const x = lado === "der" ? ancho - d * 0.2 : lado === "izq" ? d * 0.2 : ancho / 2;
      const y = lado === "abajo" ? r.bottom - d * 0.12 : r.top + r.height / 2;
      return { x: x, y: y, s: escala, tags: 0, rama: 0 };
    };
  }

  function construir() {
    const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
    const alto = () => window.innerHeight;
    const lista = [];
    const agregar = (seccion, destino, desde, hasta) =>
      seccion && lista.push({ destino: destino, desde: desde, hasta: hasta });

    const hero = document.getElementById("inicio");
    agregar(hero, enHueco(hueco, 0),
      () => -Infinity,
      () => docTop(hero) + hero.offsetHeight * 0.15);

    const eco = document.querySelector("#ecosistema .pillars");
    const ecoSec = document.getElementById("ecosistema");
    agregar(eco, eco && asomar("der", eco, 1.5),
      () => docTop(ecoSec) - alto() * 0.35,
      () => docTop(ecoSec) + ecoSec.offsetHeight - alto() * 0.7);

    const fuerzas = document.getElementById("fuerzas-lista");
    const fuerzasSec = document.getElementById("fuerzas");
    agregar(fuerzas, fuerzas && asomar("izq", fuerzas, 1.5),
      () => docTop(fuerzasSec) - alto() * 0.2,
      () => docTop(fuerzasSec) + fuerzasSec.offsetHeight - alto() * 0.75);

    document.querySelectorAll(".branch").forEach(function (rama, i) {
      const aside = rama.querySelector(".branch__aside");
      if (!aside) return;
      let h = aside.querySelector(".orb-slot");
      if (!h) {
        h = crearHueco("orb-slot--branch");
        aside.appendChild(h);
      }
      agregar(rama, enHueco(h, i + 1),
        () => docTop(rama) - alto() * 0.45,
        () => docTop(rama) + rama.offsetHeight - alto() * 0.75);
    });

    const filo = document.getElementById("filosofia");
    agregar(filo, filo && asomar("abajo", filo, 1.7),
      () => docTop(filo) - alto() * 0.15,
      () => docTop(filo) + filo.offsetHeight - alto() * 0.85);

    const contacto = document.querySelector("#contacto .contact__intro");
    if (contacto) {
      let h = contacto.querySelector(".orb-slot");
      if (!h) {
        h = crearHueco("orb-slot--contact");
        contacto.appendChild(h);
      }
      agregar(contacto, enHueco(h, 0),
        () => docTop(contacto) - alto() * 0.55,
        () => Infinity);
    }

    paradas = lista;
  }

  /* Para viajar entre dos paradas sin cruzar textos, la esfera sale de la
     pantalla a medio camino: por la izquierda o la derecha si las dos paradas
     están de ese lado, o por abajo si cambia de lado. Devuelve el punto de
     control de una curva cuadrática cuyo punto medio queda fuera de la vista. */
  function desvio(a, b) {
    const ancho = document.documentElement.clientWidth;
    const alto = window.innerHeight;
    const r = (base * (a.s + b.s)) / 4 + 24;
    const mitad = ancho / 2;
    let m;
    if (a.x < mitad && b.x < mitad) {
      m = { x: -r, y: (a.y + b.y) / 2 };
    } else if (a.x > mitad && b.x > mitad) {
      m = { x: ancho + r, y: (a.y + b.y) / 2 };
    } else {
      m = { x: (a.x + b.x) / 2, y: alto + r * 2 };
    }
    return { x: 2 * m.x - (a.x + b.x) / 2, y: 2 * m.y - (a.y + b.y) / 2 };
  }

  /* Destino según el scroll: parada fija o mezcla entre dos paradas. */
  function destino() {
    const y = window.scrollY;
    for (let i = 0; i < paradas.length; i++) {
      const p = paradas[i];
      const fin = p.hasta();
      if (y <= fin) {
        if (i === 0 || y >= p.desde()) return p.destino();
        const prev = paradas[i - 1];
        const ini = prev.hasta();
        const t = suave(Math.min(1, Math.max(0, (y - ini) / Math.max(1, p.desde() - ini))));
        const a = prev.destino();
        const b = p.destino();
        const c = desvio(a, b);
        const u = 1 - t;
        return {
          x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
          y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
          s: mezclar(a.s, b.s, t),
          tags: mezclar(a.tags, b.tags, t),
          rama: t < 0.5 ? a.rama : b.rama,
          peso: (a.rama ? 1 - t : 0) + (b.rama ? t : 0)
        };
      }
    }
    return paradas[paradas.length - 1].destino();
  }

  function pintar() {
    const meta = destino();
    if (meta.peso === undefined) meta.peso = meta.rama ? 1 : 0;

    if (!actual) {
      actual = Object.assign({}, meta);
    } else {
      const k = 0.2;
      actual.x = mezclar(actual.x, meta.x, k);
      actual.y = mezclar(actual.y, meta.y, k);
      actual.s = mezclar(actual.s, meta.s, k);
      actual.tags = mezclar(actual.tags, meta.tags, k);
      actual.peso = mezclar(actual.peso, meta.peso, 0.12);
      actual.rama = meta.rama;
    }

    escenario.style.setProperty("--orb-x", actual.x.toFixed(1) + "px");
    escenario.style.setProperty("--orb-y", actual.y.toFixed(1) + "px");
    escenario.style.setProperty("--orb-s", actual.s.toFixed(4));
    escenario.style.setProperty("--orb-tags", actual.tags.toFixed(3));

    if (actual.rama) {
      alineacion.angulo = ANGULO_RAMA[actual.rama - 1];
      orbita.setAttribute("data-orb-rama", String(actual.rama));
    } else {
      orbita.removeAttribute("data-orb-rama");
    }
    alineacion.peso = actual.peso;

    const quieto =
      Math.abs(actual.x - meta.x) < 0.3 && Math.abs(actual.y - meta.y) < 0.3 &&
      Math.abs(actual.s - meta.s) < 0.001 && Math.abs(actual.peso - meta.peso) < 0.002;
    cuadro = quieto ? 0 : window.requestAnimationFrame(pintar);
  }

  function pedirCuadro() {
    if (escenario && !cuadro) cuadro = window.requestAnimationFrame(pintar);
  }

  /* Gira la órbita para que la rama activa quede arriba (giro = -ángulo). */
  function alinear(giro) {
    if (alineacion.peso < 0.001) return giro;
    const objetivo = -alineacion.angulo;
    const cercano = objetivo + Math.round((giro - objetivo) / 360) * 360;
    return mezclar(giro, cercano, alineacion.peso);
  }

  function activar() {
    if (escenario) return;
    base = orbita.getBoundingClientRect().width || 384;
    hueco = crearHueco("orb-slot--hero");
    visual.insertBefore(hueco, orbita);
    escenario = document.createElement("div");
    escenario.className = "orb-stage";
    escenario.setAttribute("aria-hidden", "true");
    escenario.style.setProperty("--orb-base", base + "px");
    escenario.appendChild(orbita);
    document.body.appendChild(escenario);
    document.documentElement.classList.add("has-orb-stage");
    ajusteGiro = alinear;
    actual = null;
    construir();
    pedirCuadro();
  }

  function desactivar() {
    if (!escenario) return;
    window.cancelAnimationFrame(cuadro);
    cuadro = 0;
    visual.insertBefore(orbita, hueco);
    hueco.remove();
    escenario.remove();
    document.querySelectorAll(".orb-slot").forEach((h) => h.remove());
    escenario = null;
    paradas = [];
    ajusteGiro = null;
    orbita.removeAttribute("data-orb-rama");
    document.documentElement.classList.remove("has-orb-stage");
  }

  function evaluar() {
    if (escritorio.matches && !movimientoReducido.matches) {
      activar();
    } else {
      desactivar();
    }
  }

  window.addEventListener("scroll", pedirCuadro, { passive: true });
  window.addEventListener("resize", function () {
    if (escenario) {
      base = document.querySelector(".orb-slot--hero").getBoundingClientRect().width || base;
      escenario.style.setProperty("--orb-base", base + "px");
    }
    pedirCuadro();
  });
  [escritorio, movimientoReducido].forEach(function (m) {
    if (m.addEventListener) m.addEventListener("change", evaluar);
  });
  // Las tarjetas de las fuerzas, las fuentes y los textos traducidos cambian
  // alturas: se vuelve a pintar cuando cambia el tamaño del contenido.
  if (window.ResizeObserver) {
    new ResizeObserver(pedirCuadro).observe(document.getElementById("contenido") || document.body);
  }
  window.addEventListener("load", pedirCuadro);

  evaluar();
}

/**
 * La cinta de palabras avanza con el scroll: al bajar corre hacia la izquierda
 * y al subir regresa, con un poco de inercia. Avanza solo con el scroll, también con
 * movimiento reducido. Sin JS queda con la animación CSS.
 */
function iniciarCinta() {
  const pista = document.querySelector(".marquee__track");

  if (!pista) {
    return;
  }

  const PIXELES_POR_PIXEL = 0.9;
  let objetivo = window.scrollY * PIXELES_POR_PIXEL;
  let actual = objetivo;
  let cuadro = 0;
  let ancho = 0;

  pista.classList.add("marquee__track--scroll");

  function medir() {
    ancho = pista.scrollWidth / 2;
  }

  function pintar() {
    cuadro = 0;
    actual += (objetivo - actual) * 0.14;

    if (ancho > 0) {
      const desplazamiento = ((actual % ancho) + ancho) % ancho;
      pista.style.transform = "translate3d(" + (-desplazamiento).toFixed(1) + "px,0,0)";
    }

    if (Math.abs(objetivo - actual) > 0.2) {
      cuadro = window.requestAnimationFrame(pintar);
    }
  }

  function pedir() {
    if (!cuadro) {
      cuadro = window.requestAnimationFrame(pintar);
    }
  }

  window.addEventListener(
    "scroll",
    function () {
      objetivo = window.scrollY * PIXELES_POR_PIXEL;
      pedir();
    },
    { passive: true }
  );

  window.addEventListener("resize", function () {
    medir();
    pedir();
  });

  window.addEventListener("load", medir);
  medir();
  pedir();
}

/**
 * Menú «Sitios» del nav: abre y cierra la lista de los demás sitios de KOA.
 * Se cierra con Escape (devuelve el foco al botón), al hacer clic fuera, al
 * salir con el teclado y al elegir una opción. Sin JS la lista queda oculta
 * (atributo hidden), pero los mismos enlaces están en el pie.
 */
function iniciarMenuSitios() {
  const item = document.getElementById("nav-sitios-item");
  const boton = document.getElementById("nav-sitios-btn");
  const menu = document.getElementById("nav-sitios");
  if (!item || !boton || !menu) {
    return;
  }

  function abrir(abierto) {
    boton.setAttribute("aria-expanded", abierto ? "true" : "false");
    menu.hidden = !abierto;
  }

  boton.addEventListener("click", function () {
    abrir(menu.hidden);
  });

  document.addEventListener("click", function (evento) {
    if (!menu.hidden && !item.contains(evento.target)) {
      abrir(false);
    }
  });

  item.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && !menu.hidden) {
      abrir(false);
      boton.focus();
    }
  });

  item.addEventListener("focusout", function (evento) {
    if (!menu.hidden && evento.relatedTarget && !item.contains(evento.relatedTarget)) {
      abrir(false);
    }
  });

  menu.addEventListener("click", function (evento) {
    if (evento.target.closest("a")) {
      abrir(false);
    }
  });
}

function iniciar() {
  renderizarRamas();
  iniciarIdioma();
  iniciarTema();
  iniciarEntrada();
  iniciarOrbita();
  iniciarRecorridoOrbita();
  iniciarCinta();
  iniciarMenuSitios();
  actualizarAnio();
  iniciarEsqueletos();
}

/**
 * Quita los esqueletos de carga cuando la página terminó de cargar (DOM, estilos,
 * fuentes e imágenes). La función y el tope de 4 s viven en el script del <head>.
 */
function iniciarEsqueletos() {
  function listo() {
    if (typeof window.koaSkelListo === "function") {
      window.koaSkelListo();
    }
  }

  if (document.readyState === "complete") {
    listo();
  } else {
    window.addEventListener("load", listo, { once: true });
  }
}

iniciar();
