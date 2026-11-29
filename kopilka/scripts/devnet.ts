// Сценарий в devnet: три копилки (цель собрана / отменена / дедлайн прошёл) + одна открытая для сайта.
// Запуск: ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=<keypair> npx tsx scripts/devnet.ts
import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import { Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import fs from "fs";
import type { Kopilka } from "../target/types/kopilka";

const provider = new anchor.AnchorProvider(anchor.AnchorProvider.env().connection, anchor.AnchorProvider.env().wallet, { commitment: "confirmed", preflightCommitment: "confirmed" });
anchor.setProvider(provider);
const program = anchor.workspace.kopilka as Program<Kopilka>;
const conn = provider.connection;
const me = provider.wallet as anchor.Wallet;
const friend = Keypair.generate();
const U = (n: number) => new BN(n * 1e6);
const now = () => Math.floor(Date.now() / 1000);
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const ex = (k: string, v: string) => `https://explorer.solana.com/${k}/${v}?cluster=devnet`;
const pda = (s: Buffer[]) => PublicKey.findProgramAddressSync(s, program.programId)[0];
const out: Record<string, string> = { program: ex("address", program.programId.toBase58()) };
const log = (k: string, v: string) => { out[k] = v; console.log(k.padEnd(20), v); };

(async () => {
  const base = now() % 1_000_000; // jar_id — уникальный для этого прогона
  const mint = await createMint(conn, me.payer, me.publicKey, null, 6);
  log("testToken", ex("address", mint.toBase58()));
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: friend.publicKey, lamports: 50_000_000 })), [me.payer]);
  const ata = async (k: PublicKey) => (await getOrCreateAssociatedTokenAccount(conn, me.payer, mint, k)).address;
  const myAta = await ata(me.publicKey), friendAta = await ata(friend.publicKey);
  await mintTo(conn, me.payer, mint, myAta, me.publicKey, 10_000e6);
  await mintTo(conn, me.payer, mint, friendAta, me.publicKey, 1_000e6);

  const jar = (id: number) => pda([Buffer.from("jar"), me.publicKey.toBuffer(), new BN(id).toArrayLike(Buffer, "le", 8)]);
  const vault = (j: PublicKey) => pda([Buffer.from("jar_vault"), j.toBuffer()]);
  const create = (id: number, goal: number, deadline: number, title: string) =>
    program.methods.createJar(new BN(id), U(goal), new BN(deadline), title).accounts({ creator: me.publicKey, beneficiary: me.publicKey, mint, tokenProgram: TOKEN_PROGRAM_ID }).rpc();
  const give = (id: number, who: Keypair, a: PublicKey, amount: number) =>
    program.methods.contribute(U(amount)).accounts({ contributor: who.publicKey, jar: jar(id), mint, vault: vault(jar(id)), contributorTokenAccount: a, tokenProgram: TOKEN_PROGRAM_ID } as any).signers([who]).rpc();
  const refund = (id: number, who: Keypair, a: PublicKey) =>
    program.methods.refund().accounts({ contributor: who.publicKey, jar: jar(id), mint, vault: vault(jar(id)), contributorTokenAccount: a, tokenProgram: TOKEN_PROGRAM_ID } as any).signers([who]).rpc();

  // 1. Цель собрана → получатель забирает
  const a = base * 10 + 1;
  log("jar1", ex("address", jar(a).toBase58()));
  log("txCreate1", ex("tx", await create(a, 100, now() + 3 * 86400, "Ноутбук для учёбы")));
  log("txGiveMe60", ex("tx", await give(a, me.payer, myAta, 60)));
  log("txGiveFriend50", ex("tx", await give(a, friend, friendAta, 50)));
  log("txClaim110", ex("tx", await program.methods.claim().accounts({ beneficiary: me.publicKey, jar: jar(a), mint, vault: vault(jar(a)), beneficiaryTokenAccount: myAta, tokenProgram: TOKEN_PROGRAM_ID } as any).rpc()));

  // 2. Создатель отменил → возврат
  const b = base * 10 + 2;
  log("jar2", ex("address", jar(b).toBase58()));
  await create(b, 1000, now() + 3 * 86400, "Поездка на хакатон");
  await give(b, friend, friendAta, 100);
  log("txCancel2", ex("tx", await program.methods.cancel().accounts({ creator: me.publicKey, jar: jar(b) } as any).rpc()));
  log("txRefund2", ex("tx", await refund(b, friend, friendAta)));

  // 3. Дедлайн прошёл без цели → возврат
  const c = base * 10 + 3;
  log("jar3", ex("address", jar(c).toBase58()));
  await create(c, 500, now() + 20, "Подарок куратору");
  await give(c, friend, friendAta, 30);
  await sleep(30);
  log("txRefundAfterDeadline3", ex("tx", await refund(c, friend, friendAta)));

  // 4. Открытая копилка для сайта
  const d = base * 10 + 4;
  await create(d, 500, now() + 14 * 86400, "Новый микрофон для подкаста");
  await give(d, me.payer, myAta, 120);
  await give(d, friend, friendAta, 60);
  log("demoJar", jar(d).toBase58());
  log("demoMint", mint.toBase58());
  fs.writeFileSync("devnet-result.json", JSON.stringify(out, null, 2) + "\n");
})().catch((e) => { console.error(e?.logs ?? "", e); process.exit(1); });
