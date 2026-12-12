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

    if (!response.ok) {
      throw new Error(data.error || "No fue posible registrar la evidencia.");
    }

    setPendingEvidenceHash("");
    setPendingEvidenceAction(null);
    setMessage(
      (action === "verify_goal"
        ? "Verificación confirmada y registrada."
        : "Liberación de fondos confirmada y registrada.") +
      " Transacción: " + hash
    );

    router.refresh();
  }

  async function executeAction(action: Action) {
    setBusy(true);

    try {
      if (pendingEvidenceHash) {
        setMessage("Reintentando el registro. No se enviará otra transacción.");
        await registerEvidence(
          pendingEvidenceHash,
          pendingEvidenceAction ?? action
        );
        return;
      }

      setMessage("Conectando con Freighter…");

      const access = await requestAccess();
      if (access.error || !access.address) {
        throw new Error("No fue posible conectar con Freighter.");
      }

      const network = await getNetworkDetails();
      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Cambia Freighter a la red Stellar Testnet.");
      }

      const operation =
        action === "verify_goal"
          ? contract.call(
              "verify_goal",
              nativeToScVal(goalId, { type: "u64" }),
              new Address(access.address).toScVal()
            )
          : contract.call(
              "release",
              nativeToScVal(goalId, { type: "u64" })
            );

      const tx = new TransactionBuilder(
        await server.getAccount(access.address),
        {
          fee: BASE_FEE,
          networkPassphrase: Networks.TESTNET,
        }
      )
        .addOperation(operation)
        .setTimeout(60)
        .build();

      const prepared = await server.prepareTransaction(tx);

      setMessage("Esperando la firma en Freighter…");

      const signed = await signTransaction(prepared.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        address: access.address,
      });

      if (signed.error) {
        throw new Error("No se pudo firmar la transacción.");
      }

      setMessage("Enviando transacción a Stellar…");

      const sent = await server.sendTransaction(
        TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET)
      );

      if (sent.status !== "PENDING") {
        throw new Error("La transacción fue rechazada: " + sent.status);
      }

      setMessage("Esperando confirmación de la blockchain…");

      const result = await server.pollTransaction(sent.hash, {
        attempts: 30,
      });

      if (result.status !== "SUCCESS") {
        throw new Error(
          "La transacción aún no está confirmada. Consulta su hash antes de reintentar: " +
          sent.hash
        );
      }

      setPendingEvidenceHash(sent.hash);
      setPendingEvidenceAction(action);
      setMessage("Transacción confirmada. Registrando evidencia…");

      try {
        await registerEvidence(sent.hash, action);
      } catch (error) {
        setMessage(
          "La transacción fue exitosa, pero falló el registro de evidencia. " +
          "Usa «Reintentar registro»; no repitas la operación. Hash: " +
          sent.hash +
          " Detalle: " +
          (error instanceof Error ? error.message : "Error desconocido")
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "No fue posible completar la operación."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!canVerify && !canRelease && !pendingEvidenceHash) return null;

  return (
    <section className="action-card">
      <h3>Acciones de seguimiento</h3>

      {pendingEvidenceHash ? (
        <button
          className="button-primary"
          onClick={() => executeAction(pendingEvidenceAction ?? "verify_goal")}
          disabled={busy}
        >
          {busy ? "Procesando…" : "Reintentar registro de evidencia"}
        </button>
      ) : (
        <div className="field-row">
          {canVerify && (
            <button
              className="button-secondary"
              onClick={() => executeAction("verify_goal")}
              disabled={busy}
            >
              Verificar cumplimiento
            </button>
          )}

          {canRelease && (
            <button
              className="button-primary"
              onClick={() => executeAction("release")}
              disabled={busy}
            >
              Liberar fondos a la fundación
            </button>
          )}
        </div>
      )}

      {message && (
        <p className="action-message" aria-live="polite">
          {message}
        </p>
      )}
    </section>
  );
}
