import { AnchorProvider, BN, Program, type Wallet } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import idl from "./idl/kopilka.json";
import type { Kopilka } from "./idl/kopilka";

export const RPC = import.meta.env.VITE_RPC ?? "https://api.devnet.solana.com";
/** Тестовый токен демо-копилок (devnet). */
export const DEMO_MINT = "3o7oku4Hz8kmC3qqtPqzuaVceUPT1gYZBr61k1GdsvDm";
export const DECIMALS = 6;
export const PROGRAM_ID = new PublicKey(idl.address);

const pda = (s: Buffer[]) => PublicKey.findProgramAddressSync(s, PROGRAM_ID)[0];
export const jarAddr = (creator: PublicKey, id: BN) => pda([Buffer.from("jar"), creator.toBuffer(), id.toArrayLike(Buffer, "le", 8)]);
export const vaultAddr = (jar: PublicKey) => pda([Buffer.from("jar_vault"), jar.toBuffer()]);
export const contributionAddr = (jar: PublicKey, who: PublicKey) => pda([Buffer.from("contribution"), jar.toBuffer(), who.toBuffer()]);

const readonly = { publicKey: PublicKey.default, signTransaction: async () => { throw new Error("Подключите кошелёк"); }, signAllTransactions: async () => { throw new Error("Подключите кошелёк"); } };
export const makeProgram = (conn: Connection, wallet?: unknown) =>
  new Program<Kopilka>(idl as Kopilka, new AnchorProvider(conn, ((wallet as Wallet) ?? readonly) as Wallet, { commitment: "confirmed" }));

export const ui = (raw: BN | bigint | number) => Number(raw.toString()) / 10 ** DECIMALS;
export const fmt = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
export const short = (k: PublicKey | string) => { const s = k.toString(); return `${s.slice(0, 4)}…${s.slice(-4)}`; };
export const explorer = (kind: "address" | "tx", v: string) => `https://explorer.solana.com/${kind}/${v}?cluster=devnet`;
export function timeLeft(deadline: number) {
  const s = deadline - Math.floor(Date.now() / 1000);
  if (s <= 0) return "дедлайн прошёл";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `осталось ${d} д ${h} ч` : h > 0 ? `осталось ${h} ч ${m} мин` : `осталось ${m} мин`;
}
