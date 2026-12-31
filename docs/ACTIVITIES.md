# Actividades — bgg-core

Catálogo de las actividades de producto: objetivo, funcionamiento y dependencias.

Las actividades **no** son plugins de terceros. Cada una suele tener:

1. Lógica en `src/query/` y/o `src/activities/<id>/`
2. Ruta en `src/api/routes/activities.ts` (o página solo-UI con query dedicada)
3. Página en `web/src/pages/activities/`
4. Entrada en el hub [`web/src/pages/ActivitiesPage.tsx`](../web/src/pages/ActivitiesPage.tsx)

| Disponibilidad | Significado |
|----------------|-------------|
| **Personal** | Core (`bgg-core`): SQLite durable, Basic Auth |
| **Profile** | Visitante: cookie de sesión; sin persistencia de duels/reviews/wishlist durable |

Documentos relacionados: [ARCHITECTURE.md](./ARCHITECTURE.md), [COMMANDS.md](./COMMANDS.md), [README.md](../README.md).

---

## Insights

| | |
|--|--|
| **ID** | `insights` |
| **Objetivo** | Ver cómo juegas (año, compañeros, peso) y cuánto del top 100 BGG tienes. |
| **Cómo** | Series y debuts desde el log de partidas; mosaico 10×10 del browse BGG (caché ~36 h); compañeros / N jugadores / peso. El historial wishlist→owned **no existe** en BGG: a partir del primer sync post-deploy se guardan `collection_status_events`. |
| **Deps** | Colección + partidas; red a BGG solo para el mosaico. |
| **Personal** | Histórico completo de plays. |
| **Profile** | Disponible; el log de plays suele ser ~1 año. |

---

## Validador de compras

| | |
|--|--|
| **ID** | `purchase-validator` |
| **Objetivo** | Decidir si un juego de BGG encaja con tu colección (owned, wishlist, preordered) antes de comprarlo. |
| **Cómo** | Busca por URL/ID/nombre; analiza overlaps por facetas (mecánicas, categorías, diseñadores…); muestra pool de solapes filtrable; opcionalmente guarda review o marca wishlist. |
| **Deps** | `BGG_TOKEN` para lookup si el juego no está en SQLite local. |
| **Personal** | Persistencia de reviews / wishlist local. |
| **Profile** | Análisis sí; `persist: false` — no guarda durable. |

---

## Comparador de juegos

| | |
|--|--|
| **ID** | `game-compare` |
| **Objetivo** | Confrontar hasta 4 títulos lado a lado (ficha, similitud, diferencias). |
| **Cómo** | Resuelve juegos por búsqueda BGG; calcula similitud Jaccard sobre facetas; resalta atributos que difieren; columnas de ancho uniforme. |
| **Deps** | Datos locales y/o lookup BGG (`BGG_TOKEN`). |
| **Personal / Profile** | Disponible en ambos (sin persistir comparaciones). |

---

## Hotness scout

| | |
|--|--|
| **ID** | `hotness-scout` |
| **Objetivo** | Ver qué de la hot list de BGG encaja con tu mesa owned. |
| **Cómo** | Descarga hot list; puntúa frente al perfil owned; excluye owned; marca wishlist/preordered. |
| **Deps** | `BGG_TOKEN` (llamada de red a BGG). |
| **Personal / Profile** | Ambos. |

---

## Wishlist inteligente

| | |
|--|--|
| **ID** | `smart-wishlist` |
| **Objetivo** | Priorizar wishlist / want-to-play según cómo juegas y huecos de la mesa. |
| **Cómo** | Análisis **local** (sin discovery de red): perfil + gaps; modos Equilibrio / Más de lo mismo / Cubre huecos; razones tipadas; chips de huecos como filtro OR. |
| **Deps** | Colección + wishlist ya sincronizadas. |
| **Personal / Profile** | Ambos (solo lectura/priorización). |

---

## Wishlist × tiendas

| | |
|--|--|
| **ID** | `wishlist-store-match` |
| **Objetivo** | Cruzar wishlist con stock/precio: Ludonauta (comparador ES) más tiendas directas de España (Mathom, Maldito Games) y de Estados Unidos (Game Nerdz, Miniature Market, Noble Knight). |
| **Cómo** | Búsqueda en vivo por ítem; match estricto por título/editorial; juego base y expansión no se cruzan; caché SQLite 24h; rate limit. Ludonauta: `GET /buscar/{q}` HTML y, para el juego con mejor título, la tabla `#juegos-mesas-tiendas`; cada fila se mapea a una tienda (Amazon, Mathom, Ferretería Ibermadrid vía Awin, etc.) y se agrupa por país. No se llama a ferreteriaibermadrid.es. Noble Knight (API Zoovu) lista copias graduadas: se muestra la condición (Nuevo / Sellado / Usado + grado NK) y el precio es el de la copia más barata en stock, con las demás como «Otras copias». Solo productos `Boxed Game` / `Blister` / `Ziplock` de Board Games. Mathom usa el ajax PrestaShop de la tienda (con cookies de sesión pública y cabeceras de navegador) y, si el XHR llega 403, la página HTML de búsqueda. Maldito Games usa Magento GraphQL `products(search:)` con `Origin`/`Referer`/`Store`. Un fallo de una tienda se registra y no aborta el resto. |
| **Deps** | Red a tiendas; pensado para uso **personal local** (no Amazon ni CSV). Cloudflare puede devolver un JS challenge (`HTTP 403 (Cloudflare challenge)`) desde IPs de datacenter (Fly y otros clouds); desde una IP doméstica las mismas peticiones suelen pasar. No se resuelven captchas ni muros de pago. |
| **Personal** | Sí. |
| **Profile** | Puede estar limitado por política de producto / rate; no es el foco de visitantes. |

---

## Wishlist × BGG Market

| | |
|--|--|
| **ID** | `wishlist-market` |
| **Objetivo** | Ver ofertas de GeekMarket para ítems de wishlist y detectar novedades al escanear. |
| **Cómo** | Consulta marketplace BGG (toda la wishlist, caché ~12h); filtra condición; ordena por interés/precio; alertas de umbral por juego. |
| **Deps** | `BGG_TOKEN`; en Personal, cron opcional (`CRON_SECRET`, Resend). |
| **Personal** | Sí + watches/cron/email. |
| **Profile** | Escaneo de sesión; sin cron durable del visitante. |

---

## Duel ranking del periodo

| | |
|--|--|
| **ID** | `pairwise-duel` |
| **Objetivo** | Elegir el juego más disfrutado de un periodo por comparaciones pairwise hasta coronar ganador. |
| **Cómo** | Crea sesión con filtros de pool; eliges entre dos; avanza hasta completar; export PNG/texto del ganador (Personal). |
| **Deps** | Partidas sincronizadas en el periodo. |
| **Personal** | Sesiones persistidas en SQLite (`duel_*`). |
| **Profile** | Sesión efímera (no durable en el volumen del Core). |

---

## Qué jugar esta noche

| | |
|--|--|
| **ID** | `what-to-play` |
| **Objetivo** | Sugerir 3–5 juegos para la mesa de hoy. |
| **Cómo** | Filtros de jugadores, tiempo, peso, categorías, mecánicas, idioma; score simple; reshuffle; `poolTotal` refleja el pool filtrado real. |
| **Deps** | Colección owned (+ things). |
| **Personal / Profile** | Ambos. |

---

## Shelf of shame

| | |
|--|--|
| **ID** | `shelf-of-shame` |
| **Objetivo** | Ver el tamaño del shelf, el polvo acumulado y herramientas para bajarlo. |
| **Cómo** | Stats (tamaño, % owned, días medios y acumulados), Gathering Dust por Date Added de BGG, recién rescatados, victorias rápidas, want to play, for trade y sugerencia unplayed. Si falta Date Added, usa last modified y lo marca como aproximado. |
| **Deps** | Colección + partidas. Date Added se scrapea en el sync de colección. |
| **Personal / Profile** | Ambos. |

---

## Calendario / rachas

| | |
|--|--|
| **ID** | `play-calendar` |
| **Objetivo** | Ver ritmo de juego: heatmap, racha actual y mejor racha. |
| **Cómo** | Heatmap del último año (presets 1/3/6/12 meses); detalle expandible por día; sin scroll horizontal forzado. |
| **Deps** | Partidas sincronizadas. |
| **Personal / Profile** | Ambos (Profile suele tener ~1 año de plays). |

---

## Relacionado (no es actividad del hub)

| Pieza | Rol |
|-------|-----|
| **Price watches** | Umbrales de precio en Configuración; campana; cron GitHub Actions → `/api/cron/market-watches`. Solo Personal. |
| **Export / compartir** | PNG + texto en duel y tops del resumen (Personal). |
