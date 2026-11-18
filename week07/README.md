# Неделя 7 — SPL Tokens и Token Extensions

> **Сеть: LOCALNET** (`solana-test-validator`, RPC `http://127.0.0.1:8899`). **Не devnet.**
> Все адреса и signatures ниже существуют только в локальном ledger и в публичных explorer'ах не найдутся.

## Что сделано

1. Через `spl-token` CLI создан токен **Builders Week7 (BW7)** на программе Token-2022 (Token Extensions), decimals 6, metadata хранится прямо в mint.
2. Себе выпущено 1 000 000 BW7.
3. Создан кошелёк получателя, ему переведено 1 000 BW7 (`--fund-recipient`).
4. TypeScript-клиент (`client/index.ts`) создал второй токен **Builders Week7 Client (BW7C)** с MetadataPointer и TokenMetadata, создал ATA, сделал `mintTo` на 500 000 и `transferChecked` на 250, затем прочитал mint и metadata (`getMint`, `getTokenMetadata`).
5. Все signatures проверены через `solana confirm`, у всех статус Finalized. Полный вывод — в `run-localnet.log`.

## Адреса (localnet)

| Что | Адрес |
|---|---|
| Кошелёк (payer, все authorities) | `DC7FBKSEfAxreHVcbPLK3gMYp16Z8Dt3epq4CP1dz8Jc` |
| Token-2022 program | `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` |
| **Mint BW7 (CLI)** | `BRr5RjPzuacogYUV6ANGMJcTi84t8NaRpSjWuQ7FFKvP` |
| ATA BW7 моего кошелька | `7Nx7HrT2Kn5ebzT8WUx8L2Luad87sphSYCkwzvLh3UnV` |
| Recipient (`keys/recipient.json`) | `6zEbGa5Tm8Zd67oVhe6N3QgZBS1Xxuw8tXheHieatZix` |
| ATA BW7 получателя | `58mCFvTSGCYCZmQHJXh4hu5Gydp9fu5K2g1fVrk2rjGD` |
| Mint BW7C (client) | `FJHbLQq8mZC2X5MepxPsiFWTj7hesDxRKukeLHjwJTL5` |
| ATA BW7C моего кошелька | `Fn9zHc5g6GvKdGRED82jTrQLQ1Nf75bYuZhpN3bDdsS9` |
| ATA BW7C получателя | `8AVWbnNk8QimhEECo5YJAGrb19HcJpFm6nrwYwqmj5Aq` |

Итоговые балансы: BW7 — у меня 999 000, у получателя 1 000; BW7C — у меня 499 750, у получателя 250.

## Signatures (localnet, все Finalized)

| Шаг | Signature |
|---|---|
| airdrop 100 SOL | `2sU71opHpneCmtDgwbepFMkEUw3pfEurwBNicH2HwnmN7ctnxWqpvHqwnzCNtaDrsmcyEnNeesrK2t77B3HZ5x69` |
| create-token (BW7) | `2nHATwLrV6y5ZBkiuihYNC2KrQLrZ3afSg3oXM4W7i9nEJ76SELUGj7D48947YPfij3vVSa9SVwHbXcw3mFAY7cN` |
| initialize-metadata | `kmVL9CrQgT27Rfrj69XPMyePo7Jc9S2ZBfPoELQCvcTiZuobr2zFe5gRoyBz5fCiExfXWxce1QuZU7f1JBEegGG` |
| update-metadata (description) | `2VzNc6JKu6AZag4HBbTKNwCA661hHKutHy9ddQQVMYWW8X16ZcRz6JJhsKvsxj21AVC4ucRSqzRF7umqEdgmoZ4E` |
| create-account (моя ATA) | `2Cz22LQzDtidyDuBEDiF8wM9TcuEQb7JsCx78DT5qXLyEw9Yfw9hxhpRHS1x1uwgDrCSKDMrbzJJm51moJiKqY6B` |
| mint 1 000 000 | `2hnFHR4crwwHm6FFKCYCfcoRWHBtsL5QGCccnVJiHJpqjkhHpUCNshFDMDL8q8BZxJTWQzjfZ5o8aEXqzEGZQo4i` |
| transfer 1 000 (+ATA получателя) | `5hSpQ5k9XuLVxhtbVvRMQeaMt6mp7V4zpSwPLE7Hcd9nH18PoFJU5xeELMX9LhATVyfBMfxKvd9RW5yxDNLqBzV1` |
| client: mint + pointer + metadata | `4jGFx3JHt7cyVtap4xnCC2TV7yYF3BEgxVqRYAW9bct1196NvqmHJqS69TsKtc8oQq4SAu2CLpN1Rei53NmscTzS` |
| client: mintTo 500 000 | `gzk4GBB7LCZmgMEhAbSZNCNbWS1hjYNF6kJDbuPm8evBRSHnyrvk8peVTc49tpNFP6YiR2dZCR3Cormvg6Qz3A6` |
| client: transferChecked 250 | `381BLtQ2YtWNavbs4MfjXJhLcYmbU6hUq836Hyy9pgkBQVbheEqtvUMK5nAfA9bsHNrrEFtR32ygPCXBXQs9H11G` |

## Команды

```bash
solana config set --url localhost --keypair ~/solana-builders-3/keys/main.json
solana airdrop 100 && solana balance

T22=TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb
spl-token --program-id $T22 create-token --enable-metadata --decimals 6
spl-token initialize-metadata <MINT> "Builders Week7" "BW7" "http://127.0.0.1:8000/metadata.json"
spl-token update-metadata <MINT> description "Учебный токен недели 7 курса Solana Builders (localnet)"
spl-token create-account <MINT>
spl-token mint <MINT> 1000000

solana-keygen new --no-bip39-passphrase --silent --outfile keys/recipient.json
spl-token transfer <MINT> 1000 <RECIPIENT> --fund-recipient --allow-unfunded-recipient

spl-token display <MINT>
solana confirm -v <SIG>
```

Клиент:

```bash
cd client && npm install
npm start                                             # localnet по умолчанию
RPC_URL=https://api.devnet.solana.com npm start       # devnet (нужен SOL на кошельке)
# переменные: RPC_URL, WALLET (путь к keypair), RECIPIENT (путь к keypair получателя, используется только pubkey)
```

## Authorities

- **Mint authority** (`DC7F…dz8Jc`) — единственный, кто может выпускать новые токены. Если сделать `spl-token authorize <MINT> mint --disable`, supply будет зафиксирован навсегда.
- **Freeze authority** — не задана (CLI по умолчанию её не ставит, в клиенте передан `null`). Поэтому заморозить чьи-либо token accounts нельзя никому — для пользователей это плюс.
- **Metadata update authority** (`DC7F…dz8Jc`) — может менять name, symbol, uri и дополнительные поля. Её можно передать другому ключу или отключить, и тогда metadata станет неизменяемой.
- **Metadata pointer authority** (`DC7F…dz8Jc`) — может перенаправить pointer на другой аккаунт metadata.

## Mint, token account, ATA, decimals

- **Mint** — аккаунт, описывающий токен: supply, decimals, authorities и расширения. Балансов в нём нет.
- **Token account** — баланс конкретного owner по конкретному mint.
- **ATA (Associated Token Account)** — token account по детерминированному адресу (PDA от `owner + token program + mint`). Адрес вычисляется заранее, поэтому отправитель может создать его за получателя (`--fund-recipient`).
- **Decimals = 6** — 1 BW7 = 1 000 000 базовых единиц. Поэтому `Supply: 1000000000000` в `spl-token display` — это 1 000 000 BW7.

## Token Extensions (Token-2022)

Token-2022 — отдельная программа, совместимая с SPL Token по базовым инструкциям. Она позволяет добавить к mint или аккаунту расширения в формате TLV. Здесь используются:

- **MetadataPointer** — указывает, где лежит metadata. У нас она указывает на сам mint.
- **TokenMetadata** — name, symbol, uri и произвольные пары key/value (`description`) хранятся прямо в аккаунте mint, без отдельной программы Metaplex.

В клиенте аккаунт создаётся с `space` под mint + MetadataPointer, а lamports выделяются с запасом под TLV-metadata: программа сама расширяет аккаунт при `initialize`. Порядок инструкций: init pointer → init mint → init metadata → update field.

`transferChecked` дополнительно проверяет mint и decimals, поэтому для Token-2022 рекомендуется именно он.

## metadata.json и URI — честно

`metadata.json` лежит в корне проекта. В on-chain поле `uri` записан **плейсхолдер** `http://127.0.0.1:8000/metadata.json`: он открывается, только если запустить в папке проекта `python3 -m http.server 8000`. В интернет файл не загружен (ни Arweave, ни IPFS). Для devnet/mainnet uri нужно заменить на публичный через `spl-token update-metadata <MINT> uri <URL>`.

## Файлы

- `metadata.json` — off-chain metadata (плейсхолдер)
- `client/index.ts`, `client/package.json` — TS-клиент
- `run-localnet.log` — все signatures, статусы `solana confirm`, вывод CLI и клиента, `solana confirm -v`, `spl-token display`
- `logs/` — сырой вывод отдельных команд
- `report_week7.docx` — отчёт
- `keys/` — keypair получателя (**в git и zip не попадает**)
