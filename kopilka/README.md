# Kopilka — копилка-цель на Solana

Итоговый проект курса Solana Builders (свой MVP вместо Liquidity Vault).

## Для Demo Day

| | |
|---|---|
| Презентация (с заметками докладчика) | https://claude.ai/artifact/U7vQALv5RiFiv42DCHffT4 |
| Сценарий демо на 5–7 минут | [docs/demo-script.md](docs/demo-script.md) |
| Вопросы и ответы для защиты | [docs/qa.md](docs/qa.md) |
 **Kopilka** — общий сбор денег на цель, где правила исполняет программа, а не тот, кто собирает:

- создатель заводит копилку: **цель**, **дедлайн** и **получатель**;
- скинуться может кто угодно, взносы каждого учитываются отдельно;
- цель собрана → деньги может забрать **только получатель**;
- к дедлайну не собрали, или создатель отменил сбор → **каждый забирает свой взнос**.

Деньги лежат на счёте, которым владеет PDA копилки. У него нет приватного ключа, поэтому ни создатель, ни получатель не могут забрать деньги в обход правил.

![Список копилок](docs/site-list.png)

## В devnet

| | |
|---|---|
| Программа | [`B7qu1F2A…`](https://explorer.solana.com/address/B7qu1F2A44ULvyf8PGaP4PqBFn7DF3pB7ybyc9X5pz27?cluster=devnet) |
| Тестовый токен | [`3o7oku4H…`](https://explorer.solana.com/address/3o7oku4Hz8kmC3qqtPqzuaVceUPT1gYZBr61k1GdsvDm?cluster=devnet) |

| Сценарий | Копилка | Транзакции |
|---|---|---|
| **Цель собрана**: «Ноутбук для учёбы», цель 100 → взносы 60 + 50 → получатель забрал 110 | [`7oBqg4GC…`](https://explorer.solana.com/address/7oBqg4GCJEKaMw3LsDWUMAgAAEXjR5thF24pLSHVjZxS?cluster=devnet) | создание [tx](https://explorer.solana.com/tx/WRgHz9ya58kLmRBUGLwdzW8GpoQnNMLKqfFfjZMsruCZTmRpfyrCM9FhDi23aKPEVpjL6B7o4KqP27vNMPNJc9M?cluster=devnet) · взнос 60 [tx](https://explorer.solana.com/tx/nP9nfMCaZzJh9nJhg2WiZF3JBHKpSXhMVDy8FTKxbKgB4AB7JVQ5oVw33QZvmVEafFphVf1fgvaPnmrJUfxJm8j?cluster=devnet) · взнос 50 [tx](https://explorer.solana.com/tx/2my9ksbbtmCzzBimZ9WUxY778MwfNcmhQtReDjWR3YQCL8rQ7K1uYakRwncufLYA1N4g5edmaq4KBH5RwSn7AYVm?cluster=devnet) · **claim** [tx](https://explorer.solana.com/tx/2DLMQonqXWwQvsHXbmLXuVrmrnwpBaZmRGyLMz5QsaaZkMQ63vAkiBrcTa6hxP3xJYWxB8nGNApJbhqqP2YkoA26?cluster=devnet) |
| **Отмена**: «Поездка на хакатон», цель 1 000 → взнос 100 → создатель отменил → участник вернул 100 | [`AW3Boci5…`](https://explorer.solana.com/address/AW3Boci5ZTjRo15RG7Xc7TnjRH9BxYSnj8dX425yxPAW?cluster=devnet) | **cancel** [tx](https://explorer.solana.com/tx/45fyRTFJprhsMSDSaLYvfcb9dcBvVzmUv3Sk2EDgiyrU6RJhB7vroZfq9GTh6HTufeVk3CvuZrsYjEcDHkN3MrY2?cluster=devnet) · **refund** [tx](https://explorer.solana.com/tx/2syMx6PuqEyTL6MPRoewR68SNb9yzUN3pxFtVS8dyDW7TwP14uq2QrFvHYMNsJaNjuopaX5eAJCwMgGnWwMCd9YD?cluster=devnet) |
| **Дедлайн прошёл**: «Подарок куратору», цель 500 → взнос 30 → срок вышел → участник вернул 30 | [`8LPy8Mc8…`](https://explorer.solana.com/address/8LPy8Mc8tYxL9BFWGZsCuouXHmyAqck9rSr65Zyc68Bo?cluster=devnet) | **refund** [tx](https://explorer.solana.com/tx/4QNsHbY7zr2WPYr3RYZkK6aXcWrbKGwDjrTZP7HNheHRT81Gos9rs6msSnSfVtDHpNNoXVcptDQjDd8P3VNoWz38?cluster=devnet) |
| **Открыта для демо**: «Новый микрофон для подкаста», 180 из 500, срок 14 дней | [`BRCV8Nag…`](https://explorer.solana.com/address/BRCV8NagZ2vwz7eWbyFnQozAR5xcVhyFBn3CK1aky9QF?cluster=devnet) | — |

## Программа (`programs/kopilka`)

| Инструкция | Кто | Что делает | Проверки |
|---|---|---|---|
| `create_jar(jar_id, goal, deadline, title)` | создатель | создаёт копилку и её счёт | цель > 0, дедлайн в будущем, название 1–64 байт |
| `contribute(amount)` | любой | переводит токены на счёт копилки, суммирует взнос | сбор открыт, дедлайн не прошёл, сумма > 0 |
| `claim()` | получатель | забирает всё со счёта копилки | только получатель, цель собрана, сбор открыт |
| `cancel()` | создатель | отменяет сбор, открывает возврат | только создатель, цель ещё не собрана |
| `refund()` | участник | возвращает свой взнос и закрывает запись о взносе | сбор отменён **или** дедлайн прошёл без цели |

### Аккаунты

| Аккаунт | Seeds | Что хранит |
|---|---|---|
| `Jar` | `["jar", creator, jar_id]` | создатель, получатель, токен, цель, собрано, дедлайн, число участников, статус, название |
| счёт копилки (token account) | `["jar_vault", jar]` | сами токены; authority — PDA `Jar` |
| `Contribution` | `["contribution", jar, contributor]` | сколько внёс участник |

- Перевод **со счёта копилки** (`claim`, `refund`) подписывает PDA копилки через `invoke_signed` (seeds `["jar", creator, jar_id, bump]`) — CPI `transfer_checked` в Token Program.
- `refund` закрывает `Contribution` (`close = contributor`): рента возвращается участнику, и вернуть взнос второй раз невозможно.
- Статусы: `Open` → `Claimed` (деньги получены) или `Cancelled` (идёт возврат). После `claim` взносы, отмена и возврат закрыты.
- События `Contributed`, `Claimed`, `Refunded` — для истории на клиенте.

## Сайт (`app/`)

![Страница копилки](docs/site-jar.png)

- Подключение кошелька (Phantom, Solflare, Backpack — сеть Devnet).
- Список всех копилок прямо из блокчейна (`getProgramAccounts`): прогресс, сколько осталось до дедлайна, статус.
- Страница копилки: собрано из цели, участники, получатель, счёт копилки в Explorer.
- Кнопки появляются по правилам программы: **Скинуться** (сбор открыт), **Забрать** (вы получатель и цель собрана), **Отменить сбор** (вы создатель), **Вернуть мой взнос** (отмена или дедлайн без цели).
- Создание копилки: название, цель, срок в днях, получатель.
- Ошибки программы показываются кодом и сообщением, успех — ссылкой на транзакцию.

## Запуск

```bash
npm install
anchor build
npm test                     # 10 тестов на локальном валидаторе
anchor deploy --provider.cluster devnet
ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=~/.config/solana/id.json npx tsx scripts/devnet.ts
cd app && npm install && npm run dev    # http://localhost:5173
```

## Тесты (`tests/kopilka.ts`, 10 passing)

- создание: копилка и счёт, владелец счёта — PDA; ошибки `ZeroGoal`, `DeadlineInPast`, `BadTitle`;
- взносы суммируются, участник считается один раз;
- `claim`: чужой — `NotBeneficiary`, получатель забирает всё; после этого взносы/отмена/возврат закрыты;
- до цели `claim` — `GoalNotReached`, возврат до отмены — `RefundNotAvailable`;
- `cancel` только создатель (`NotCreator`), после отмены возврат работает, второй возврат невозможен;
- после дедлайна взносы закрыты (`DeadlinePassed`), возврат работает, `claim` невозможен;
- сумма 0 — `ZeroAmount`.

Ключи (`*-keypair.json`, `id.json`) в репозиторий не попадают.
