"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestAccess, getNetworkDetails, signTransaction } from "@stellar/freighter-api";
import { Address, BASE_FEE, Contract, Networks, TransactionBuilder, nativeToScVal, rpc } from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const contract = new Contract("CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA");

export default function DonateButton({ goalId }: { goalId: number }) {
  const router = useRouter();
  const [amount, setAmount] = useState("1");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function donate() {
    setBusy(true);
    try {
      const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
      if (!match) throw new Error("Cantidad no válida");
      const stroops = BigInt(match[1]) * BigInt(10000000) + BigInt((match[2] ?? "").padEnd(7, "0"));

      setMessage("Conectando Freighter.");
      const access = await requestAccess();
      if (access.error || !access.address) throw new Error("No se pudo conectar Freighter");
      const network = await getNetworkDetails();
      if (network.networkPassphrase !== Networks.TESTNET) throw new Error("Cambia Freighter a Testnet");

      const tx = new TransactionBuilder(await server.getAccount(access.address), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
        .addOperation(contract.call("deposit",
          nativeToScVal(goalId, { type: "u64" }),
          new Address(access.address).toScVal(),
          nativeToScVal(stroops, { type: "i128" })))
        .setTimeout(60)
        .build();
      const prepared = await server.prepareTransaction(tx);

      setMessage("Firma en Freighter.");
      const signed = await signTransaction(prepared.toXDR(), { networkPassphrase: Networks.TESTNET, address: access.address });
      if (signed.error) throw new Error("Firma cancelada o fallida");

      setMessage("Enviando.");
      const sent = await server.sendTransaction(TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET));
      if (sent.status !== "PENDING") { let why = ""; try { why = JSON.stringify(sent.errorResult, (_k, v) => typeof v === "bigint" ? v.toString() : v).slice(0, 300); } catch {} throw new Error("Rechazada: " + sent.status + " " + why); }
      const result = await server.pollTransaction(sent.hash, { attempts: 30 });
      if (result.status !== "SUCCESS") throw new Error(`Sin confirmar. Revisa antes de reintentar: ${sent.hash}`);

      fetch("/api/evidence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hash: sent.hash, goalId, donor: access.address, amount: stroops.toString() }) }).catch(() => {});
      setMessage("¡Donación confirmada!");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al donar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <input className="border rounded px-3 py-2 w-28" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Cantidad en XLM" />
      <button className="ml-2 border rounded px-4 py-2" onClick={donate} disabled={busy}>Donar XLM</button>
      <p>{message}</p>
    </div>
  );
}
