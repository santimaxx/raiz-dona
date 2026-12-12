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

type Action = "verify_goal" | "release";

export default function GoalActions({
  goalId,
  canVerify,
  canRelease,
}: {
  goalId: number;
  canVerify: boolean;
  canRelease: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingEvidenceHash, setPendingEvidenceHash] = useState("");
  const [pendingEvidenceAction, setPendingEvidenceAction] = useState<Action | null>(null);

  async function registerEvidence(hash: string, action: Action) {
    const response = await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hash }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "No fue posible registrar la evidencia.");

    setPendingEvidenceHash("");
    setPendingEvidenceAction(null);
    setMessage(
      (action === "verify_goal" ? "Verificación confirmada y registrada." : "Liberación de fondos confirmada y registrada.") +
      " Transacción: " + hash
    );
    router.refresh();
  }

  async function executeAction(action: Action) {
    setBusy(true);
    try {
      if (pendingEvidenceHash) {
        setMessage("Reintentando el registro de evidencia. No se enviará otra transacción.");
        await registerEvidence(pendingEvidenceHash, pendingEvidenceAction ?? action);
        return;
      }

      setMessage("Conectando con Freighter…");
      const access = await requestAccess();
      if (access.error || !access.address) throw new Error("No fue posible conectar Freighter.");

      const network = await getNetworkDetails();
      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Cambia la red de Freighter a Stellar Testnet.");
      }

      const operation = action === "verify_goal"
        ? contract.call(
            "verify_goal",
            nativeToScVal(goalId, { type: "u64" }),
            new Address(access.address).toScVal()
          )
        : contract.call("release", nativeToScVal(goalId, { type: "u64" }));

      const tx = new TransactionBuilder(await server.getAccount(access.address), {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(operation)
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

      setMessage("Esperando confirmación de la red…");
      const result = await server.pollTransaction(sent.hash, { attempts: 30 });
      if (result.status !== "SUCCESS") {
        throw new Error("La confirmación sigue pendiente. Hash: " + sent.hash);
      }

      setPendingEvidenceHash(sent.hash);
      setPendingEvidenceAction(action);
      setMessage("Transacción confirmada. Registrando evidencia…");
      try {
        await registerEvidence(sent.hash, action);
      } catch (error) {
        setMessage(
          "La acción se confirmó en la red, pero falló el registro de evidencia. Reintenta el registro; no repitas la acción. Hash: " +
          sent.hash + " · " + (error instanceof Error ? error.message : "Error desconocido")
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible completar la acción.");
    } finally {
      setBusy(false);
    }
  }

  if (!canVerify && !canRelease && !pendingEvidenceHash) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {pendingEvidenceHash ? (
          <button
            className="action-button secondary"
            onClick={() => executeAction(pendingEvidenceAction ?? "verify_goal")}
            disabled={busy}
          >
            {busy ? "Procesando…" : "Reintentar registro de evidencia"}
          </button>
        ) : (
          <>
            {canVerify && (
              <button className="action-button secondary" onClick={() => executeAction("verify_goal")} disabled={busy}>
                {busy ? "Procesando…" : "Verificar meta"}
              </button>
            )}
            {canRelease && (
              <button className="action-button" onClick={() => executeAction("release")} disabled={busy}>
                {busy ? "Procesando…" : "Liberar fondos a la fundación"}
              </button>
            )}
          </>
        )}
      </div>
      {message && <p className="action-message" aria-live="polite">{message}</p>}
    </div>
  );
}
