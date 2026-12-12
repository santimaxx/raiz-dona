"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  requestAccess,
  getNetworkDetails,
  signTransaction,
} from "@stellar/freighter-api";
import {
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const contract = new Contract("CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA");

export default function DonateButton({ goalId }: { goalId: number }) {
  const router = useRouter();
  const [amount, setAmount] = useState("1");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingEvidenceHash, setPendingEvidenceHash] = useState("");

  async function registerEvidence(hash: string) {
    const response = await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hash }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "No fue posible registrar la evidencia.");

    setPendingEvidenceHash("");
    setMessage("Aporte confirmado y evidencia registrada correctamente.");
    router.refresh();
  }

  async function donate() {
    setBusy(true);
    try {
      if (pendingEvidenceHash) {
        setMessage("Reintentando el registro de evidencia.");
        await registerEvidence(pendingEvidenceHash);
        return;
      }

      const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
      if (!match) throw new Error("Ingresa un monto válido (máximo 7 decimales).");
      const stroops = BigInt(match[1]) * BigInt(10000000) +
        BigInt((match[2] ?? "").padEnd(7, "0"));

      setMessage("Conectando con Freighter…");
      const access = await requestAccess();
      if (access.error || !access.address) throw new Error("No fue posible conectar Freighter.");

      const network = await getNetworkDetails();
      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Cambia la red de Freighter a Stellar Testnet.");
      }

      const tx = new TransactionBuilder(await server.getAccount(access.address), {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(contract.call(
          "deposit",
          nativeToScVal(goalId, { type: "u64" }),
          new Address(access.address).toScVal(),
          nativeToScVal(stroops, { type: "i128" })
        ))
        .setTimeout(60)
        .build();

      const prepared = await server.prepareTransaction(tx);
      setMessage("Esperando la firma en Freighter…");
      const signed = await signTransaction(prepared.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        address: access.address,
      });
      if (signed.error) throw new Error("No se pudo firmar la transacción.");

      setMessage("Enviando transacción a Stellar…");
      const sent = await server.sendTransaction(
        TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET)
      );
      if (sent.status !== "PENDING") throw new Error("Transacción rechazada: " + sent.status);

      const result = await server.pollTransaction(sent.hash, { attempts: 30 });
      if (result.status !== "SUCCESS") {
        throw new Error("La confirmación sigue pendiente. Hash: " + sent.hash);
      }

      setPendingEvidenceHash(sent.hash);
      setMessage("Aporte confirmado en Stellar. Registrando evidencia…");
      try {
        await registerEvidence(sent.hash);
      } catch {
        setMessage("El aporte ya se confirmó, pero falló el registro de evidencia. Reintenta el registro; no vuelvas a donar. Hash: " + sent.hash);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible completar el aporte.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label>
          <span className="field-label">Monto del aporte (XLM)</span>
          <input
            className="amount-input"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-label="Monto del aporte en XLM"
            disabled={busy || Boolean(pendingEvidenceHash)}
            inputMode="decimal"
          />
        </label>
        <button className="action-button" onClick={donate} disabled={busy}>
          {busy ? "Procesando…" : pendingEvidenceHash ? "Reintentar registro" : "Aportar con Freighter"}
        </button>
      </div>
      {message && <p className="action-message" role="status">{message}</p>}
    </div>
  );
}
