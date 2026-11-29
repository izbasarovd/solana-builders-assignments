import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint, createAccount, mintTo, getAccount } from "@solana/spl-token";
import { assert, expect } from "chai";
import type { Kopilka } from "../target/types/kopilka";

describe("kopilka — копилка-цель", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.kopilka as Program<Kopilka>;
  const conn = provider.connection;
  const admin = provider.wallet as anchor.Wallet;
  const creator = Keypair.generate(), dana = Keypair.generate(), alice = Keypair.generate(), bob = Keypair.generate(), eve = Keypair.generate();
  const acc: Record<string, PublicKey> = {};
  let mint: PublicKey;
  const U = (n: number) => new BN(n * 1e6);
  const now = () => Math.floor(Date.now() / 1000);
  const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
  const pda = (s: Buffer[]) => PublicKey.findProgramAddressSync(s, program.programId)[0];
  const jarAddr = (id: number) => pda([Buffer.from("jar"), creator.publicKey.toBuffer(), new BN(id).toArrayLike(Buffer, "le", 8)]);
  const vaultAddr = (jar: PublicKey) => pda([Buffer.from("jar_vault"), jar.toBuffer()]);
  const bal = async (k: Keypair) => Number((await getAccount(conn, acc[k.publicKey.toBase58()])).amount) / 1e6;
  const code = async (p: Promise<unknown>) => {
    try { await p; return "OK"; } catch (e: any) { return e?.error?.errorCode?.code ?? String(e).slice(0, 80); }
  };

  const create = (id: number, goal: number, deadline: number, title = "Ноутбук для учёбы", beneficiary = dana.publicKey) =>
    program.methods.createJar(new BN(id), U(goal), new BN(deadline), title)
      .accounts({ creator: creator.publicKey, beneficiary, mint, tokenProgram: TOKEN_PROGRAM_ID }).signers([creator]).rpc();
  const give = (id: number, who: Keypair, amount: number) =>
    program.methods.contribute(U(amount)).accounts({
      contributor: who.publicKey, jar: jarAddr(id), mint, vault: vaultAddr(jarAddr(id)),
      contributorTokenAccount: acc[who.publicKey.toBase58()], tokenProgram: TOKEN_PROGRAM_ID,
    } as any).signers([who]).rpc();
  const claim = (id: number, who = dana) =>
    program.methods.claim().accounts({
      beneficiary: who.publicKey, jar: jarAddr(id), mint, vault: vaultAddr(jarAddr(id)),
      beneficiaryTokenAccount: acc[who.publicKey.toBase58()], tokenProgram: TOKEN_PROGRAM_ID,
    } as any).signers([who]).rpc();
  const cancel = (id: number, who = creator) =>
    program.methods.cancel().accounts({ creator: who.publicKey, jar: jarAddr(id) } as any).signers([who]).rpc();
  const refund = (id: number, who: Keypair) =>
    program.methods.refund().accounts({
      contributor: who.publicKey, jar: jarAddr(id), mint, vault: vaultAddr(jarAddr(id)),
      contributorTokenAccount: acc[who.publicKey.toBase58()], tokenProgram: TOKEN_PROGRAM_ID,
    } as any).signers([who]).rpc();

  before(async () => {
    for (const k of [creator, dana, alice, bob, eve]) {
      const sig = await conn.requestAirdrop(k.publicKey, 2 * LAMPORTS_PER_SOL);
      await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash()) }, "confirmed");
    }
    mint = await createMint(conn, admin.payer, admin.publicKey, null, 6);
    for (const k of [dana, alice, bob, eve]) {
      acc[k.publicKey.toBase58()] = await createAccount(conn, admin.payer, mint, k.publicKey, Keypair.generate());
      await mintTo(conn, admin.payer, mint, acc[k.publicKey.toBase58()], admin.publicKey, 1000e6);
    }
  });

  describe("сбор достигает цели", () => {
    it("create_jar: создаёт копилку и её счёт (владелец — PDA копилки)", async () => {
      await create(1, 100, now() + 120);
      const j = await program.account.jar.fetch(jarAddr(1));
      assert.equal(j.goal.toNumber(), 100e6);
      assert.equal(j.title, "Ноутбук для учёбы");
      assert.ok(j.beneficiary.equals(dana.publicKey));
      assert.deepEqual(j.status, { open: {} });
      assert.ok((await getAccount(conn, vaultAddr(jarAddr(1)))).owner.equals(jarAddr(1)));
    });

    it("create_jar: ошибки — нулевая цель, прошедший дедлайн, пустое название", async () => {
      expect(await code(create(90, 0, now() + 60))).to.equal("ZeroGoal");
      expect(await code(create(91, 10, now() - 10))).to.equal("DeadlineInPast");
      expect(await code(create(92, 10, now() + 60, "  "))).to.equal("BadTitle");
    });

    it("contribute: взносы суммируются, участник считается один раз", async () => {
      await give(1, alice, 40);
      await give(1, alice, 20);
      await give(1, bob, 50);
      const j = await program.account.jar.fetch(jarAddr(1));
      assert.equal(j.raised.toNumber(), 110e6);
      assert.equal(j.contributors, 2);
      const c = await program.account.contribution.fetch(pda([Buffer.from("contribution"), jarAddr(1).toBuffer(), alice.publicKey.toBuffer()]));
      assert.equal(c.amount.toNumber(), 60e6);
    });

    it("claim: чужой не может забрать, получатель забирает всё", async () => {
      expect(await code(claim(1, eve))).to.equal("NotBeneficiary");
      const before = await bal(dana);
      await claim(1);
      assert.equal(await bal(dana) - before, 110);
      assert.deepEqual((await program.account.jar.fetch(jarAddr(1))).status, { claimed: {} });
    });

    it("после claim: взносы, отмена и возврат закрыты", async () => {
      expect(await code(give(1, eve, 5))).to.equal("NotOpen");
      expect(await code(cancel(1))).to.equal("NotOpen");
      expect(await code(refund(1, alice))).to.equal("RefundNotAvailable");
    });
  });

  describe("создатель отменяет сбор", () => {
    it("claim до цели и возврат до отмены — ошибки", async () => {
      await create(2, 1000, now() + 120, "Поездка на хакатон");
      await give(2, alice, 100);
      expect(await code(claim(2))).to.equal("GoalNotReached");
      expect(await code(refund(2, alice))).to.equal("RefundNotAvailable");
    });

    it("cancel: только создатель", async () => {
      expect(await code(cancel(2, eve))).to.equal("NotCreator");
      await cancel(2);
      assert.deepEqual((await program.account.jar.fetch(jarAddr(2))).status, { cancelled: {} });
    });

    it("refund: участник получает свой взнос, второй раз — нельзя", async () => {
      const before = await bal(alice);
      await refund(2, alice);
      assert.equal(await bal(alice) - before, 100);
      assert.equal((await program.account.jar.fetch(jarAddr(2))).raised.toNumber(), 0);
      expect(await code(refund(2, alice))).to.not.equal("OK");
    });
  });

  describe("дедлайн прошёл, цель не собрана", () => {
    it("после дедлайна взносы закрыты, деньги возвращаются, claim невозможен", async () => {
      await create(3, 500, now() + 5, "Подарок куратору");
      await give(3, bob, 30);
      await sleep(8);
      expect(await code(give(3, eve, 5))).to.equal("DeadlinePassed");
      expect(await code(claim(3))).to.equal("GoalNotReached");
      const before = await bal(bob);
      await refund(3, bob);
      assert.equal(await bal(bob) - before, 30);
      assert.equal(Number((await getAccount(conn, vaultAddr(jarAddr(3)))).amount), 0);
    });
  });

  it("сумма 0 — ошибка ZeroAmount", async () => {
    await create(4, 10, now() + 120, "Пицца на дедлайн");
    expect(await code(give(4, alice, 0))).to.equal("ZeroAmount");
  });
});
