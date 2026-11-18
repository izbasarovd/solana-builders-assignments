// Week 7 client: Token-2022 mint with MetadataPointer + TokenMetadata, ATA, mintTo, transferChecked.
// Config via env (defaults = LOCALNET):
//   RPC_URL   (default http://127.0.0.1:8899; for devnet: https://api.devnet.solana.com)
//   WALLET    (default ~/solana-builders-3/keys/main.json)
//   RECIPIENT (default ../keys/recipient.json — only the public key is used)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  ExtensionType, TOKEN_2022_PROGRAM_ID, TYPE_SIZE, LENGTH_SIZE,
  getMintLen, createInitializeMetadataPointerInstruction, createInitializeMintInstruction,
  getOrCreateAssociatedTokenAccount, mintTo, transferChecked, getMint, getAccount,
  getTokenMetadata, getMetadataPointerState,
} from "@solana/spl-token";
import {
  createInitializeInstruction, createUpdateFieldInstruction, pack, type TokenMetadata,
} from "@solana/spl-token-metadata";

const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8899";
const WALLET = process.env.WALLET ?? path.join(os.homedir(), "solana-builders-3/keys/main.json");
const RECIPIENT = process.env.RECIPIENT ?? path.resolve(process.cwd(), "../keys/recipient.json");
const DECIMALS = 6;

const loadKp = (p: string) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
const log = (k: string, v: unknown) => console.log(`${k.padEnd(28)} ${v}`);

async function main() {
  const connection = new Connection(RPC_URL, "confirmed");
  const payer = loadKp(WALLET);
  const recipient = loadKp(RECIPIENT).publicKey;
  const network = RPC_URL.includes("127.0.0.1") || RPC_URL.includes("localhost") ? "localnet" : RPC_URL;

  log("Network", network);
  log("RPC", RPC_URL);
  log("Payer", payer.publicKey.toBase58());
  log("Payer SOL", (await connection.getBalance(payer.publicKey)) / 1e9);

  // 1. Mint with MetadataPointer -> itself, and TokenMetadata stored in the mint account
  const mintKp = Keypair.generate();
  const mint = mintKp.publicKey;
  const metadata: TokenMetadata = {
    mint,
    name: "Builders Week7 Client",
    symbol: "BW7C",
    uri: "http://127.0.0.1:8000/metadata.json",
    additionalMetadata: [["description", "Token created by TS client, week 7 (localnet)"]],
  };
  const mintLen = getMintLen([ExtensionType.MetadataPointer]);
  const metadataLen = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  const lamports = await connection.getMinimumBalanceForRentExemption(mintLen + metadataLen);

  const createTx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey, newAccountPubkey: mint, space: mintLen, lamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    createInitializeMetadataPointerInstruction(mint, payer.publicKey, mint, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint, DECIMALS, payer.publicKey, null, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: payer.publicKey,
      mint, mintAuthority: payer.publicKey,
      name: metadata.name, symbol: metadata.symbol, uri: metadata.uri,
    }),
    createUpdateFieldInstruction({
      programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: payer.publicKey,
      field: "description", value: metadata.additionalMetadata[0][1],
    }),
  );
  const sigCreate = await sendAndConfirmTransaction(connection, createTx, [payer, mintKp]);
  log("Mint", mint.toBase58());
  log("SIG create mint+metadata", sigCreate);

  // 2. ATAs
  const payerAta = await getOrCreateAssociatedTokenAccount(
    connection, payer, mint, payer.publicKey, false, "confirmed", undefined, TOKEN_2022_PROGRAM_ID);
  log("Payer ATA", payerAta.address.toBase58());
  const recipientAta = await getOrCreateAssociatedTokenAccount(
    connection, payer, mint, recipient, false, "confirmed", undefined, TOKEN_2022_PROGRAM_ID);
  log("Recipient", recipient.toBase58());
  log("Recipient ATA", recipientAta.address.toBase58());

  // 3. mintTo 500 000 tokens
  const sigMint = await mintTo(connection, payer, mint, payerAta.address, payer, 500_000n * 10n ** BigInt(DECIMALS),
    [], undefined, TOKEN_2022_PROGRAM_ID);
  log("SIG mintTo 500000", sigMint);

  // 4. transferChecked 250 tokens (checks mint + decimals)
  const sigTransfer = await transferChecked(connection, payer, payerAta.address, mint, recipientAta.address, payer,
    250n * 10n ** BigInt(DECIMALS), DECIMALS, [], undefined, TOKEN_2022_PROGRAM_ID);
  log("SIG transferChecked 250", sigTransfer);

  // 5. Read back
  const mintInfo = await getMint(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID);
  const pointer = getMetadataPointerState(mintInfo);
  const md = await getTokenMetadata(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID);
  console.log("\n--- getMint");
  log("supply (base units)", mintInfo.supply);
  log("decimals", mintInfo.decimals);
  log("mintAuthority", mintInfo.mintAuthority?.toBase58() ?? "None");
  log("freezeAuthority", mintInfo.freezeAuthority?.toBase58() ?? "None");
  log("metadataPointer.authority", pointer?.authority?.toBase58());
  log("metadataPointer.address", pointer?.metadataAddress?.toBase58());
  console.log("--- getTokenMetadata");
  log("updateAuthority", md?.updateAuthority?.toBase58());
  log("name", md?.name);
  log("symbol", md?.symbol);
  log("uri", md?.uri);
  for (const [k, v] of md?.additionalMetadata ?? []) log(k, v);
  console.log("--- balances");
  const ui = async (a: PublicKey) =>
    Number((await getAccount(connection, a, "confirmed", TOKEN_2022_PROGRAM_ID)).amount) / 10 ** DECIMALS;
  log("payer", await ui(payerAta.address));
  log("recipient", await ui(recipientAta.address));
}

main().catch((e) => { console.error(e); process.exit(1); });
