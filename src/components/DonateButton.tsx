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
      throw new Error(data.error || "Could not register blockchain evidence");
    }

    setPendingEvidenceHash("");
    setMessage("Donation confirmed and evidence registered.");
    router.refresh();
  }

  async function donate() {
    setBusy(true);

    try {
      // If Stellar already confirmed a previous donation, retry only its evidence.
      if (pendingEvidenceHash) {
        setMessage("Retrying evidence registration.");
        await registerEvidence(pendingEvidenceHash);
        return;
      }

      const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
      if (!match) throw new Error("Invalid amount. Use up to 7 decimals.");

      const stroops =
        BigInt(match[1]) * BigInt(10000000) +
        BigInt((match[2] ?? "").padEnd(7, "0"));

      setMessage("Connecting Freighter.");
      const access = await requestAccess();

      if (access.error || !access.address) {
        throw new Error("Could not connect Freighter.");
      }

      const network = await getNetworkDetails();

      if (network.networkPassphrase !== Networks.TESTNET) {
        throw new Error("Switch Freighter to Stellar Testnet.");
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

      setMessage("Waiting for Freighter signature.");
      const signed = await signTransaction(prepared.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        address: access.address,
      });

      if (signed.error) throw new Error("Transaction signing failed.");

      setMessage("Submitting transaction.");
      const sent = await server.sendTransaction(
        TransactionBuilder.fromXDR(
          signed.signedTxXdr,
          Networks.TESTNET
        )
      );

      if (sent.status !== "PENDING") {
        throw new Error("Transaction rejected: " + sent.status);
      }

      const result = await server.pollTransaction(sent.hash, {
        attempts: 30,
      });

      if (result.status !== "SUCCESS") {
        throw new Error(
          "Confirmation pending. Check this hash before retrying: " +
          sent.hash
        );
      }

      // Save the confirmed hash before attempting the database request.
      setPendingEvidenceHash(sent.hash);
      setMessage("Donation confirmed on Stellar. Registering evidence.");

      try {
        await registerEvidence(sent.hash);
      } catch (error) {
        setMessage(
          "Donation confirmed on Stellar, but evidence registration failed. " +
          "Use the button to retry without donating again. Hash: " +
          sent.hash
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Donation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        className="border rounded px-3 py-2 w-28"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        aria-label="Amount in XLM"
        disabled={busy || Boolean(pendingEvidenceHash)}
      />

      <button
        className="ml-2 border rounded px-4 py-2"
        onClick={donate}
        disabled={busy}
      >
        {busy
          ? "Processing..."
          : pendingEvidenceHash
            ? "Retry evidence registration"
            : "Donate XLM"}
      </button>

      <p className="break-words text-sm">{message}</p>
    </div>
  );
}
