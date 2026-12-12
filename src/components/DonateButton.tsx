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

    if (!response.ok) {
      throw new Error(data.error || "No fue posible registrar la evidencia.");
    }

    setPendingEvidenceHash("");
    setMessage("Donación confirmada y evidencia registrada.");
    router.refresh();
  }

  async function donate() {
    setBusy(true);

    try {
      if (pendingEvidenceHash) {
        setMessage("Reintentando el registro de la evidencia.");
        await registerEvidence(pendingEvidenceHash);
        return;
      }

      const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
      if (!match) throw new Error("Ingresa un monto válido, con máximo 7 decimales.");

      const stroops =
        BigInt(match[1]) * BigInt(10000000) +
        BigInt((match[2] ?? "").padEnd(7, "0"));

      setMessage("Conectando con Freighter…");
      const access = await requestAccess();

      if (access.error || !access.address) {
        throw new Error("No fue posible conectar con Freighter.");
      }

      const network = await getNetworkDetails();

      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Cambia Freighter a la red Stellar Testnet.");
      }

      const tx = new TransactionBuilder(
        await server.getAccount(access.address),
        {
          fee: BASE_FEE,
          networkPassphrase: Networks.TESTNET,
        }
      )
        .addOperation(
          contract.call(
            "deposit",
            nativeToScVal(goalId, { type: "u64" }),
            new Address(access.address).toScVal(),
            nativeToScVal(stroops, { type: "i128" })
          )
        )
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
        TransactionBuilder.fromXDR(
          signed.signedTxXdr,
          Networks.TESTNET
        )
      );

      if (sent.status !== "PENDING") {
        throw new Error("La transacción fue rechazada: " + sent.status);
      }

      const result = await server.pollTransaction(sent.hash, {
        attempts: 30,
      });

      if (result.status !== "SUCCESS") {
        throw new Error(
          "La confirmación está pendiente. Consulta este hash antes de reintentar: " +
          sent.hash
        );
      }

      setPendingEvidenceHash(sent.hash);
      setMessage("Donación confirmada en Stellar. Registrando evidencia…");

      try {
        await registerEvidence(sent.hash);
      } catch {
        setMessage(
          "La donación fue confirmada, pero falló el registro de evidencia. " +
          "Usa el botón para reintentarlo sin volver a donar. Hash: " +
          sent.hash
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible completar la donación.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="action-card">
      <h3>Registrar un aporte</h3>
      <label className="field-label" htmlFor="donation-amount">
        Monto de prueba en XLM
      </label>
      <div className="field-row">
        <input
          id="donation-amount"
          className="amount-input"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="Monto en XLM"
          disabled={busy || Boolean(pendingEvidenceHash)}
        />
        <button
          className="button-primary"
          onClick={donate}
          disabled={busy}
        >
          {busy
            ? "Procesando…"
            : pendingEvidenceHash
              ? "Reintentar registro"
              : "Aportar con Freighter"}
        </button>
      </div>
      <p className="action-message" aria-live="polite">
        {message || "La operación requiere una firma en la billetera Freighter conectada a Stellar Testnet."}
      </p>
    </section>
  );
}
