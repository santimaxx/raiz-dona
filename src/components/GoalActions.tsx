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
      throw new Error(data.error || "Could not register blockchain evidence.");
    }

    setPendingEvidenceHash("");
    setPendingEvidenceAction(null);
    setMessage(
      (action === "verify_goal"
        ? "Verification confirmed and recorded."
        : "Funds release confirmed and recorded.") +
      " Transaction: " + hash
    );

    router.refresh();
  }

  async function executeAction(action: Action) {
    setBusy(true);

    try {
      // If the blockchain action already succeeded, retry only database registration.
      if (pendingEvidenceHash) {
        setMessage("Retrying evidence registration. No new blockchain transaction will be sent.");
        await registerEvidence(
          pendingEvidenceHash,
          pendingEvidenceAction ?? action
        );
        return;
      }

      setMessage("Connecting to Freighter.");

      const access = await requestAccess();
      if (access.error || !access.address) {
        throw new Error("Could not connect Freighter.");
      }

      const network = await getNetworkDetails();
      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Switch Freighter to Stellar Testnet.");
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

      setMessage("Waiting for wallet signature.");

      const signed = await signTransaction(prepared.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        address: access.address,
      });

      if (signed.error) {
        throw new Error("Transaction signing failed.");
      }

      setMessage("Submitting transaction.");

      const sent = await server.sendTransaction(
        TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET)
      );

      if (sent.status !== "PENDING") {
        throw new Error("Transaction rejected: " + sent.status);
      }

      setMessage("Waiting for blockchain confirmation.");

      const result = await server.pollTransaction(sent.hash, {
        attempts: 30,
      });

      if (result.status !== "SUCCESS") {
        throw new Error(
          "Transaction not confirmed. Check its status before retrying: " +
          sent.hash
        );
      }

      // Save the confirmed hash before attempting the database request.
      setPendingEvidenceHash(sent.hash);
      setPendingEvidenceAction(action);

      setMessage("Blockchain transaction confirmed. Recording evidence.");

      try {
        await registerEvidence(sent.hash, action);
      } catch (error) {
        setMessage(
          "Blockchain transaction succeeded, but evidence registration failed. " +
          "Use Retry evidence registration; do not submit the action again. Hash: " +
          sent.hash +
          " Error: " +
          (error instanceof Error ? error.message : "Unknown error")
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Transaction failed."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!canVerify && !canRelease && !pendingEvidenceHash) return null;

  return (
    <div className="space-y-3 rounded-xl border p-4">
      <h3 className="font-semibold">Goal administration</h3>

      {pendingEvidenceHash ? (
        <button
          className="rounded border px-4 py-2"
          onClick={() => executeAction(pendingEvidenceAction ?? "verify_goal")}
          disabled={busy}
        >
          {busy ? "Processing..." : "Retry evidence registration"}
        </button>
      ) : (
        <>
          {canVerify && (
            <button
              className="rounded border px-4 py-2"
              onClick={() => executeAction("verify_goal")}
              disabled={busy}
            >
              Verify milestone
            </button>
          )}

          {canRelease && (
            <button
              className="rounded border px-4 py-2"
              onClick={() => executeAction("release")}
              disabled={busy}
            >
              Release funds to foundation
            </button>
          )}
        </>
      )}

      {message && (
        <p className="break-words text-sm" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  );
}
