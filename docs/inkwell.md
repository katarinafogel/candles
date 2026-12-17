# Inkwell Modern D2 в Мастерской

Figma: [Foundations](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=373-1221),
[каталог](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=244-3),
[вход и регистрация](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=191-2),
[каркас Мастерской](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=225-3).

- `src/components/inkwell/tokens.css`: общие цвета и размеры Inkwell под классом `.inkwell`. Не подменять глобальные переменные `--g-*`: их также используют Гримуар и Витрина.
- `Controls.tsx`: `InkwellField`/`InkwellInput` соответствуют полям [обычному](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=513-19708) и [с ошибкой](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=513-19760); `InkwellButton` использует варианты [primary](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=514-20752), [secondary](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=514-20755) и текстовое действие. Состояния доступны администратору на `/workshop/dev/components`.
- `WorkshopAuth.tsx` использует новые компоненты. `Layout.tsx` подключает новый каркас, а содержимое ещё не переведённых маршрутов остаётся на существующих компонентах и их текущей палитре, включая фон под текстом.
- Боковая навигация: [раскрыто](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=606-21630) и [свёрнуто](https://www.figma.com/design/7y8ncCN7Vsca5GsW10gaGu?node-id=609-22611). Без орнамента; верх первой активной строки совпадает с верхом рабочей области. Действие сворачивания золотое и без заливки, состояние хранится отдельно для браузера.
- Следующие компоненты добавляем по мере переноса готовых сценариев. Общие legacy-компоненты не переименовываем массово; удаляем только после миграции потребителей.

Проверки перед слиянием: `npm test`, `npm run build`. В превью стоит сверить шесть состояний входа/регистрации, светлую и тёмную палитры старого содержимого, каркас на десктопе и мобильном, навигацию, меню профиля и отсутствие изменений в соседних приложениях.
