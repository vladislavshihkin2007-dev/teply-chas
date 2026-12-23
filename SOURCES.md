# «Тёплый час» — источники и материалы

«Тёплый час» — вымышленная кофейня и концептуальный дизайн-проект. Название, адрес, часы работы, меню, цены, команда, мероприятия и правила придуманы для демонстрации интерфейса и не описывают реальный бизнес.

## Фотографии атмосферы

В галерее используются восемь фотографий из **Wikimedia Commons**. Исходные файлы получены через API Wikimedia Commons, уменьшены до ширины 1400 px и перекодированы в WebP; дополнительная обрезка выполняется средствами CSS. Содержание снимков не ретушировалось. Локальные файлы находятся в `assets/images/`, поэтому при просмотре сайта внешние запросы к фотохостингам не нужны.

Фотографии служат **атмосферными референсами**: на них другие кафе и напитки, а не реальное помещение или команда «Тёплого часа».

| № | Локальный файл | Автор | Исходная страница | Лицензия |
| --- | --- | --- | --- | --- |
| 01 | `atmosphere-01.webp` | Kalan (Wikimedia Commons) | <https://commons.wikimedia.org/wiki/File:BusimCafe.jpg> | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) |
| 02 | `atmosphere-02.webp` | Chevanon Photography | <https://commons.wikimedia.org/wiki/File:Close-up_of_Woman_Holding_Coffee_Cup_at_Cafe_(28217840617).jpg> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 03 | `atmosphere-03.webp` | Izabela Russell | <https://commons.wikimedia.org/wiki/File:Cute_cafe_(8314434643).jpg> | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| 04 | `atmosphere-04.webp` | Kim Sanso | <https://commons.wikimedia.org/wiki/File:Latte_art_4.jpg> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 05 | `atmosphere-05.webp` | Mx. Granger | <https://commons.wikimedia.org/wiki/File:City_Caf%C3%A9,_Rocha,_Uruguay.jpg> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 06 | `atmosphere-06.webp` | Shixart1985 | <https://commons.wikimedia.org/wiki/File:Cozy_cafe_interior_with_stylish_seating_and_large_windows_on_a_quiet_street.jpg> | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| 07 | `atmosphere-07.webp` | Edward | <https://commons.wikimedia.org/wiki/File:Cup_of_coffee_in_Caf%C3%A9_Butter_-_Prenzlauer_Berg,_Berlin.jpg> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 08 | `atmosphere-08.webp` | Irvan Ary Maulana | <https://commons.wikimedia.org/wiki/File:Matcha_tea_latte_with_rosetta_latte_art.jpg> | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |

Для материалов CC BY и CC BY-SA указаны автор, ссылка на исходник, лицензия и характер изменений. Преобразованные копии снимков 01 и 08 распространяются с сохранением условий соответствующих лицензий CC BY-SA.

## Шрифты

Локальные файлы в `assets/fonts/` получены из Google Fonts и распространяются по **SIL Open Font License 1.1**:

- **Onest** — основной текст и интерфейс: <https://fonts.google.com/specimen/Onest>.
- **Unbounded** — крупные заголовки и акценты: <https://fonts.google.com/specimen/Unbounded>.
- Лицензия: <https://openfontlicense.org/>.

## Иллюстрации и код

- SVG-стакан на первом экране, иллюстрации напитков, интерьерные миниатюры и портреты команды созданы для этого проекта.
- Ася Воронова, Марк Лебедев и Лена Орлова — вымышленные персонажи. Портреты являются иллюстрациями, а не фотографиями реальных людей.
- Сайт написан на HTML, CSS и JavaScript без сторонних библиотек и аналитики.

## Демо-режим и приватность

Форма брони проверяет поля только в браузере. Данные никуда не отправляются, не сохраняются и исчезают при обновлении страницы. Подтверждение на экране демонстрирует интерфейс, а не реальную бронь.

## Состав проекта

- `index.html`, `styles.css`, `app.js` — основная страница без сборки.
- `assets/images/` — восемь локальных фотографий WebP.
- `assets/fonts/` — локальные шрифты.
- `sources.html` — эта информация в оформлении сайта.
- `SOURCES.md` — текстовая версия источников.
- `preview/` — галерея проверочных скриншотов.
