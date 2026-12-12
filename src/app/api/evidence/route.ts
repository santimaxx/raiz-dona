import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rpc } from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const CONTRACT_ID = "CCEW4AJFY77XGHB474CGZOS26KBDKWBUHCV2XBN7HOOLRRFPN6LQP5UN";

export async function POST(req: Request) {
  try {
    const { hash, goalId, donor, amount } = await req.json();

    if (typeof hash !== "string" || !/^[0-9a-f]{64}$/i.test(hash)) {
      return NextResponse.json({ error: "Invalid hash" }, { status: 400 });
    }
    if (typeof amount !== "string" || !/^\d+$/.test(amount) || !Number.isInteger(goalId)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    if (typeof donor !== "string" || !/^G[A-Z2-7]{55}$/.test(donor)) {
      return NextResponse.json({ error: "Invalid donor" }, { status: 400 });
    }

    const tx = await server.getTransaction(hash);
    if (tx.status !== "SUCCESS") {
      return NextResponse.json({ error: "Transaction not confirmed" }, { status: 409 });
    }

    const existing = await prisma.blockchainEvidence.findUnique({ where: { transactionHash: hash } });
    if (existing) return NextResponse.json({ status: "already-recorded" });

    const stroops = BigInt(amount);
    const unit = BigInt(10000000);
    const xlm = `${stroops / unit}.${(stroops % unit).toString().padStart(7, "0")}`;

    await prisma.$transaction(async (db) => {
      const donation = await db.donation.create({
        data: {
          type: "CASH",
          status: "RECEIVED",
          donorName: donor,
          description: `Deposit to goal #${goalId}`,
          amount: xlm,
          currency: "XLM",
          receivedAt: new Date(),
        },
      });

      const audit = await db.auditEvent.create({
        data: {
          action: "DEPOSIT_CONFIRMED",
          entityType: "Donation",
          entityId: donation.id,
          actorId: donor,
          details: { goalId, amountStroops: amount, network: "testnet" },
        },
      });

      await db.blockchainEvidence.create({
        data: {
          auditEventId: audit.id,
          network: "stellar-testnet",
          transactionHash: hash,
          contractAddress: CONTRACT_ID,
        },
      });
    });

    return NextResponse.json({ status: "recorded" }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not record evidence" }, { status: 500 });
  }
}