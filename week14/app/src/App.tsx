import { useCallback, useEffect, useMemo, useState } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction, getAccount } from "@solana/spl-token";
import { DEMO_MINT, contributionAddr, explorer, fmt, jarAddr, makeProgram, short, timeLeft, ui, vaultAddr } from "./kopilka";

type Jar = {
  address: PublicKey; creator: PublicKey; beneficiary: PublicKey; mint: PublicKey; vault: PublicKey; jarId: BN;
  goal: number; raised: number; deadline: number; contributors: number; status: "open" | "claimed" | "cancelled"; title: string;
};
const statusOf = (s: object) => Object.keys(s)[0] as Jar["status"];
const STATUS_TEXT = { open: "идёт сбор", claimed: "деньги получены", cancelled: "сбор отменён" };

export default function App() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const program = useMemo(() => makeProgram(connection, wallet), [connection, wallet]);
  const [jars, setJars] = useState<Jar[] | null>(null);
  const [sel, setSel] = useState<string | null>(() => new URLSearchParams(location.hash.slice(1)).get("jar"));
  const [mine, setMine] = useState<{ contributed: number; balance: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string; sig?: string } | null>(null);
  const [amount, setAmount] = useState("50");
  const [form, setForm] = useState({ title: "", goal: "500", days: "14", beneficiary: "" });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const all = await program.account.jar.all();
    const list: Jar[] = all.map(({ publicKey, account: a }) => ({
      address: publicKey, creator: a.creator, beneficiary: a.beneficiary, mint: a.mint, vault: a.vault, jarId: a.jarId,
      goal: ui(a.goal), raised: ui(a.raised), deadline: a.deadline.toNumber(), contributors: a.contributors, status: statusOf(a.status), title: a.title,
    }));
    list.sort((x, y) => (x.status === "open" ? 0 : 1) - (y.status === "open" ? 0 : 1) || y.deadline - x.deadline);
    setJars(list);
  }, [program]);
  useEffect(() => { load().catch((e) => setNote({ ok: false, text: String(e?.message ?? e) })); }, [load]);
  useEffect(() => { location.hash = sel ? `jar=${sel}` : ""; }, [sel]);

  const jar = jars?.find((j) => j.address.toBase58() === sel) ?? null;
  useEffect(() => {
    setMine(null);
    if (!jar || !wallet) return;
    (async () => {
      const c = await program.account.contribution.fetchNullable(contributionAddr(jar.address, wallet.publicKey));
      let balance = 0;
      try { balance = ui((await getAccount(connection, getAssociatedTokenAddressSync(jar.mint, wallet.publicKey))).amount); } catch { /* нет счёта */ }
      setMine({ contributed: c ? ui(c.amount) : 0, balance });
    })();
  }, [jar?.address.toBase58(), wallet, program, connection, jars]);

  const run = async (label: string, fn: () => Promise<string>) => {
    setBusy(label); setNote(null);
    try { const sig = await fn(); setNote({ ok: true, text: `${label}: готово`, sig }); await load(); }
    catch (e: any) { const c = e?.error?.errorCode?.code; setNote({ ok: false, text: c ? `${c}: ${e.error.errorMessage}` : (e?.message ?? String(e)) }); }
    finally { setBusy(null); }
  };
  const u = (s: string) => new BN(Math.round(Number(s.replace(",", ".")) * 1e6));
  const myAta = (mint: PublicKey) => getAssociatedTokenAddressSync(mint, wallet!.publicKey);
  const common = (j: Jar) => ({ jar: j.address, mint: j.mint, vault: j.vault, tokenProgram: TOKEN_PROGRAM_ID });

  const contribute = (j: Jar) => run("Взнос", () =>
    program.methods.contribute(u(amount)).accounts({ contributor: wallet!.publicKey, contributorTokenAccount: myAta(j.mint), ...common(j) } as any).rpc());
  const claim = (j: Jar) => run("Получение", () =>
    program.methods.claim().accounts({ beneficiary: wallet!.publicKey, beneficiaryTokenAccount: myAta(j.mint), ...common(j) } as any)
      .preInstructions([createAssociatedTokenAccountIdempotentInstruction(wallet!.publicKey, myAta(j.mint), wallet!.publicKey, j.mint)]).rpc());
  const cancel = (j: Jar) => run("Отмена", () => program.methods.cancel().accounts({ creator: wallet!.publicKey, jar: j.address } as any).rpc());
  const refund = (j: Jar) => run("Возврат", () =>
    program.methods.refund().accounts({ contributor: wallet!.publicKey, contributorTokenAccount: myAta(j.mint), ...common(j) } as any).rpc());
  const create = () => run("Копилка создана", async () => {
    const id = new BN(Date.now() % 1e12);
    const beneficiary = form.beneficiary.trim() ? new PublicKey(form.beneficiary.trim()) : wallet!.publicKey;
    const deadline = new BN(Math.floor(Date.now() / 1000) + Math.round(Number(form.days) * 86400));
    const sig = await program.methods.createJar(id, u(form.goal), deadline, form.title.trim())
      .accounts({ creator: wallet!.publicKey, beneficiary, mint: new PublicKey(DEMO_MINT), tokenProgram: TOKEN_PROGRAM_ID }).rpc();
    setSel(jarAddr(wallet!.publicKey, id).toBase58()); setCreating(false);
    return sig;
  });

  const me = wallet?.publicKey;
  const now = Math.floor(Date.now() / 1000);

  return (
    <div className="page">
      <header className="top">
        <button className="brand" onClick={() => { setSel(null); setCreating(false); }}><span className="coin" aria-hidden />Kopilka<span className="net">devnet</span></button>
        <WalletMultiButton />
      </header>

      {!jar && !creating && (
        <>
          <section className="hero">
            <h1>Копилка, которая отдаёт деньги только по правилам.</h1>
            <p className="lede">Собирайте на общую цель с друзьями. Цель собрана — деньги уходят получателю. Не собрали к сроку — каждый забирает свой взнос. Решает программа в Solana, а не тот, кто собирает.</p>
            <button className="primary" onClick={() => setCreating(true)} disabled={!wallet}>{wallet ? "Создать копилку" : "Подключите кошелёк, чтобы создать"}</button>
          </section>
          <section>
            <h2 className="sec">Копилки</h2>
            {jars === null && <p className="muted">Читаю копилки из блокчейна…</p>}
            {jars?.length === 0 && <p className="muted">Пока ни одной. Создайте первую.</p>}
            <ul className="jars">
              {jars?.map((j) => (
                <li key={j.address.toBase58()}>
                  <button className={`jar-row ${j.status}`} onClick={() => setSel(j.address.toBase58())}>
                    <span className="t">{j.title}</span>
                    <Progress raised={j.raised} goal={j.goal} />
                    <span className="meta"><b className="num">{fmt(j.raised)}</b> из <span className="num">{fmt(j.goal)}</span> · {j.status === "open" ? timeLeft(j.deadline) : STATUS_TEXT[j.status]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {creating && (
        <form className="panel create" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <h2>Новая копилка</h2>
          <label>На что собираем<input required maxLength={60} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Например: ноутбук для учёбы" /></label>
          <div className="two">
            <label>Цель, токенов<input inputMode="decimal" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></label>
            <label>Срок, дней<input inputMode="numeric" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
          </div>
          <label>Получатель (адрес, по умолчанию вы)<input value={form.beneficiary} onChange={(e) => setForm({ ...form, beneficiary: e.target.value })} placeholder={me?.toBase58()} /></label>
          <p className="muted small">Токен — тестовый токен демо <code>{short(DEMO_MINT)}</code>.</p>
          <div className="row"><button className="primary" disabled={!!busy || !form.title.trim()}>{busy ? "Создаю…" : "Создать"}</button><button type="button" className="ghost" onClick={() => setCreating(false)}>Отмена</button></div>
        </form>
      )}

      {jar && (
        <section className="detail">
          <button className="back" onClick={() => setSel(null)}>← Все копилки</button>
          <h1 className="title">{jar.title}</h1>
          <p className={`state ${jar.status}`}>{jar.status === "open" ? timeLeft(jar.deadline) : STATUS_TEXT[jar.status]}</p>
          <div className="big"><span className="num">{fmt(jar.raised)}</span><span className="of">из {fmt(jar.goal)}</span></div>
          <Progress raised={jar.raised} goal={jar.goal} large />
          <dl className="facts">
            <div><dt>Участников</dt><dd className="num">{jar.contributors}</dd></div>
            <div><dt>Получатель</dt><dd><a href={explorer("address", jar.beneficiary.toBase58())} target="_blank" rel="noreferrer">{short(jar.beneficiary)}</a>{me?.equals(jar.beneficiary) && " (вы)"}</dd></div>
            <div><dt>Дедлайн</dt><dd>{new Date(jar.deadline * 1000).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</dd></div>
            <div><dt>Счёт копилки</dt><dd><a href={explorer("address", jar.vault.toBase58())} target="_blank" rel="noreferrer">{short(jar.vault)}</a></dd></div>
          </dl>

          {!wallet && <p className="muted">Подключите кошелёк (Devnet), чтобы скинуться.</p>}
          {wallet && mine && (
            <div className="actions">
              <p className="muted">Ваш взнос: <b className="num">{fmt(mine.contributed)}</b> · на кошельке <span className="num">{fmt(mine.balance)}</span></p>
              {jar.status === "open" && now < jar.deadline && (
                <form className="row" onSubmit={(e) => { e.preventDefault(); contribute(jar); }}>
                  <input aria-label="Сумма взноса" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <button className="primary" disabled={!!busy}>{busy === "Взнос" ? "Отправляю…" : "Скинуться"}</button>
                </form>
              )}
              {jar.status === "open" && me!.equals(jar.beneficiary) && jar.raised >= jar.goal && <button className="primary" onClick={() => claim(jar)} disabled={!!busy}>Забрать {fmt(jar.raised)}</button>}
              {jar.status === "open" && me!.equals(jar.creator) && jar.raised < jar.goal && <button className="ghost" onClick={() => cancel(jar)} disabled={!!busy}>Отменить сбор</button>}
              {mine.contributed > 0 && (jar.status === "cancelled" || (jar.status === "open" && now >= jar.deadline && jar.raised < jar.goal)) &&
                <button className="primary" onClick={() => refund(jar)} disabled={!!busy}>Вернуть мой взнос {fmt(mine.contributed)}</button>}
            </div>
          )}
          <p className="rules muted small">Правила зашиты в программу: забрать деньги может только получатель и только когда цель собрана; вернуть взнос — только после дедлайна без цели или после отмены.</p>
        </section>
      )}

      {note && (
        <div className={`toast ${note.ok ? "ok" : "err"}`} role="status">
          {note.text} {note.sig && <a href={explorer("tx", note.sig)} target="_blank" rel="noreferrer">транзакция</a>}
          <button className="x" aria-label="Закрыть" onClick={() => setNote(null)}>×</button>
        </div>
      )}
    </div>
  );
}

function Progress({ raised, goal, large }: { raised: number; goal: number; large?: boolean }) {
  const p = Math.min(100, (raised / goal) * 100);
  return (
    <span className={`prog ${large ? "lg" : ""}`} role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <span className={`fill ${p >= 100 ? "done" : ""}`} style={{ width: `${p}%` }} />
    </span>
  );
}
