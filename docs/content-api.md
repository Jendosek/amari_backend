# Content API: нотатки для фронтенду

Тексти й фото сторінок (головна, «Про нас», блог, хедер і футер) приходять з бекенду. Сторінка — це впорядкований список блоків; фронт для кожного `type` має свій React-компонент і рендерить блоки по черзі.

Базова адреса: `http://localhost:3000/api/v1`. Swagger: `/api/docs`, розділи `content` і `admin / content`.

## Як отримати контент у себе

```bash
git pull
npx prisma migrate dev
npm run catalog:sync   # демо-товари для «Найчастіше обирають»
npm run content:sync   # сторінки з prisma/content/pages + фото в Cloudinary
```

Повторний запуск безпечний: нічого не дублює і не вантажить фото повторно.

## Маршрут

### `GET /content/pages/:slug`

Без токена. Повертає лише опубліковані сторінки і лише видимі блоки, у порядку сторінки.

```json
{
  "slug": "home",
  "title": "Головна",
  "seoDescription": "AMARI — сучасний одяг...",
  "blocks": [
    { "id": "01a2...", "type": "heroSlider", "data": { "slides": [ ... ] } },
    { "id": "01a2...", "type": "categoryLinks", "data": { "items": [ ... ] } }
  ]
}
```

| Сторінка | slug |
|---|---|
| Хедер, рядок «Доставка / Обмін / Ми поруч», футер | `global` |
| Головна | `home` |
| Про нас | `about` |
| Блог | `blog` |
| Інформаційні сторінки (коли з'являться) | `delivery`, `returns`, `faq`, `size-guide`, `care`, `contacts`, `privacy`, `terms` |

- Невідома або неопублікована сторінка → `404`: показуємо сторінку «не знайдено».
- `title` і `seoDescription` — для `<title>` і `<meta name="description">`.
- **`global` завантажуємо один раз** при старті застосунку (у layout), а не на кожній сторінці.
- Відповідь кешується браузером на 60 секунд (`Cache-Control: public, max-age=60`), далі працює `ETag` → `304`. Після зміни в адмінці сайт оновиться протягом хвилини.
- Порядок полів усередині `data` не гарантований (так зберігає Postgres): звертатися лише за назвою поля.
- **Невідомий `type` пропускати мовчки** (`default: return null`): бекенд може додати новий тип блоку раніше, ніж фронт його зверстає.

## Спільні формати

### Картинка

```json
{ "url": "https://res.cloudinary.com/.../amari-dev/content/home/hero-1-3f9a1c2b.png", "publicId": "...", "alt": "Пара в денімі" }
```

- `alt` завжди заповнений — ставимо в `<img alt>`.
- Розмір під місце на сторінці — трансформацією Cloudinary після `/upload/`:
  `.../upload/c_fill,w_1600,q_auto,f_auto/...` (hero), `.../upload/c_fill,w_600,h_800,q_auto,f_auto/...` (плитки).
  `q_auto,f_auto` самі обирають якість і формат (WebP/AVIF), тож оригінальний PNG на 8 МБ браузер не завантажує.
- `imageMobile` (де є) — окреме кадрування для мобільного: `<picture><source media="(max-width: 767px)" srcset="mobile"><img src="desktop"></picture>`. Якщо його немає, всюди `imageDesktop` / `image`.

### Посилання

Не URL, а об'єкт: фронт сам перетворює його на свій маршрут, тож зміна роутингу не ламає контент.

| `link.type` | Поля | Приклад маршруту на фронті |
|---|---|---|
| `category` | `slug` | `/catalog/zhinky-sukni` |
| `product` | `slug` | `/product/suknia-midi-z-lonu` |
| `page` | `slug` | `/about`, `/blog`, `/info/delivery` |
| `catalog` | `query`: `category?`, `sale?`, `new?`, `bestseller?`, `sort?` | `/catalog?new=true` |
| `external` | `url` (`https://...` або `mailto:...`) | `<a href target="_blank" rel="noopener">`, для `mailto:` без `target` |

Одна функція на весь фронт, наприклад `toRoute(link): string`. `query` — це ті самі параметри, що й у `GET /products` (див. `docs/catalog-api.md`).

### Текст

- Поля з абзацами (`text`, `markdown`) — **Markdown**: абзаци через порожній рядок, `**жирний**`. Рендерити, наприклад, `react-markdown` **без** `rehype-raw` (без сирого HTML), тоді контент не може підкинути скрипт.
- Короткі поля (`title`, `subtitle`, `buttonText`, `eyebrow`) — звичайний текст.
- `tagline` у футері містить `\n` — `white-space: pre-line`.
- **Великі літери з макета** (ЧОЛОВІКИ, ЖІНОЧА КОЛЕКЦІЯ, ПРО МОДУ…) у контенті записані звичайним регістром: це стиль, `text-transform: uppercase`.

## Типи блоків

Позначка `?` — поле може бути відсутнім.

### `global`

**`headerNav`** — меню хедера: `items: [{ text, link }]`.
«Категорії» має `link: { type: "catalog", query: {} }` — на ньому відкривати мегаменю з дерева `GET /categories`.

**`serviceLinks`** — рядок над футером: `items: [{ title, text, link }]`.

**`footer`**:
- `label?` — «AMARI / BEYOND THE OBVIOUS.»
- `tagline?` — «Інший погляд на звичне.\nБільше простору для вас.»
- `email`
- `columns: [{ title, links: [{ text, link }] }]` — Каталог, Допомога, Про бренд, Соцмережі (соцмережі — посилання `external`, біля них стрілка ↗)
- `copyright`
- `legalLinks: [{ text, link }]` — Політика конфіденційності, Публічна оферта

Великий логотип, перемикач «Україна / UA ₴» і «Вгору ↑» — частина верстки, не контенту.

### `home`

**`heroSlider`** — `slides: [{ eyebrow?, title, buttonText?, link?, imageDesktop, imageMobile?, theme }]`.
`theme: "light"` — світлий текст поверх фото, `"dark"` — темний. Номери 01 / 02 / 03 — це індекси слайдів.

**`categoryLinks`** — ЧОЛОВІКИ / ЖІНКИ / НОВИНКИ ↗: `items: [{ title, subtitle?, link, image? }]`.

**`lookbook`** — «Нові образи вже тут»: `title`, `text?`, `buttonText?`, `link?`, `tabs: [{ label, looks: [...] }]`.
Образ — це фото з необов'язковим підписом або товаром:
```json
{ "image": { "url": "...", "publicId": "...", "alt": "..." }, "title": "Міська муза" }
```
Коли образ стане товаром каталогу, у ньому з'явиться `productSlug`, а бекенд при кожному запиті додасть актуальні дані:
```json
{
  "image": { ... },
  "productSlug": "miska-muza",
  "product": { "name": "Міська муза", "slug": "miska-muza", "price": 1665000, "oldPrice": null, "isSale": false }
}
```
Тобто фронт показує `product.name` і ціну, якщо є `product`, інакше `title` (якщо є). Якщо товар архівували, образ зникає з відповіді; вкладка без образів теж.

**`editorialGallery`** — «Чоловіча та жіноча колекції»: `title`, `text?`, `images: [картинка, ...]` (2–8), `link?`. Розмитий фон — центральне фото з CSS `filter: blur()`.

**`productRow`** — рядок товарів: `title`, `source: { kind, categorySlug? }`, `limit`, `buttonText?`, `link?`.
Товари фронт бере сам:

| `source.kind` | Запит |
|---|---|
| `new` | `GET /products?sort=newest&limit={limit}` |
| `popular` | `GET /products?sort=popular&limit={limit}` |
| `bestseller` | `GET /products?bestseller=true&limit={limit}` |
| `sale` | `GET /products?sale=true&limit={limit}` |
| `category` | `GET /products?category={categorySlug}&limit={limit}` |

Картки — звичайні `CatalogProductCard` (з токеном — із сердечками).

**`collectionBanners`** — «Жіноча / Чоловіча колекція»: `items: [{ title, subtitle?, buttonText?, link, image, imageMobile? }]`.

**`brandInfo`** — «Наша філософія» + фото + «Наш підхід»: `columns: [{ title, text }]`, `image?`, `tagline?` («За межами очевидного.»).

### `about`, `blog`

**`banner`** — фото на всю ширину з текстом поверх: `eyebrow?`, `title`, `text?`, `note?`, `buttonText?`, `link?`, `image`, `imageMobile?`, `theme`, `align: "left" | "center"`, `cards: [{ image, caption? }]`.
`cards` — «полароїди» на «Про нас» (біла рамка, нахил і підпис — CSS). `note` — рядок унизу банера блогу.

**`editorial`** — фото поруч із текстом: `title`, `subtitle?`, `text`, `image`, `layout: "imageLeft" | "imageRight"`, `buttonText?`, `link?`.
На мобільному зазвичай фото зверху, текст під ним, незалежно від `layout`.

### Інформаційні сторінки

**`richText`** — `markdown`: Доставка, Повернення, FAQ… до появи макета.

## Приклад рендеру

```tsx
const BLOCKS: Record<string, React.FC<{ data: any }>> = {
  heroSlider: HeroSlider,
  categoryLinks: CategoryLinks,
  lookbook: Lookbook,
  editorialGallery: EditorialGallery,
  productRow: ProductRow,
  collectionBanners: CollectionBanners,
  brandInfo: BrandInfo,
  banner: Banner,
  editorial: Editorial,
  richText: RichText,
};

export function ContentPage({ blocks }: { blocks: ContentBlock[] }) {
  return blocks.map((block) => {
    const Block = BLOCKS[block.type];
    return Block ? <Block key={block.id} data={block.data} /> : null;
  });
}
```

## Заглушки, які ще уточнюються з дизайнерами

- Слайди 02 і 03 hero (зараз — фото й тексти колекцій).
- Підписи під Чоловіки / Жінки / Новинки (у макеті «Explore womenswear»).
- «Взуття та аксесуари» у футері веде на жіноче взуття, «Колекції» — на блог.
- Посилання соцмереж — на головні сторінки Instagram, Pinterest, TikTok.
- «Нові образи»: поки лише вкладка «Жінки»; образи ще не товари каталогу, тому без ціни (лише «Міська муза» з підписом).
- Прихований блок «Новинки» (`productRow`, `source: new`) — секція з ТЗ, якої ще немає в макеті: компонент той самий, що й «Найчастіше обирають».

Коли зміниться макет, зміниться JSON у `prisma/content/pages`, а структура блоків — ні.

## Редагування

- `tools/admin.html` → вкладка «Контент»: сторінки, блоки як JSON, кнопка «Фото у місце курсора», помилки з точним шляхом (`blocks[2].data.title should not be empty`).
- API адмінки: `GET/PUT/DELETE /admin/content/pages/:slug` (роль ADMIN). `PUT` замінює сторінку цілком; фото — `POST /admin/uploads?folder=content`.