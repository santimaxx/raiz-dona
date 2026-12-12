import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGoal } from "@/lib/stellar";
import { rpc, scValToNative, xdr } from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const CONTRACT_ID = "CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA";
const STROOPS_PER_XLM = BigInt(10000000);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const hash = body.hash;

    if (typeof hash !== "string" || !/^[0-9a-f]{64}$/i.test(hash)) {
      return NextResponse.json({ error: "Invalid hash" }, { status: 400 });
    }

    const existing = await prisma.blockchainEvidence.findUnique({
      where: { transactionHash: hash },
    });

    if (existing) {
      return NextResponse.json({ status: "already-recorded" });
    }

    const tx = await server.getTransaction(hash);

    if (tx.status !== "SUCCESS") {
      return NextResponse.json(
        { error: "Transaction not confirmed" },
        { status: 409 }
      );
    }

    const opsRes = await fetch(
      `https://horizon-testnet.stellar.org/transactions/${hash}/operations`,
      { cache: "no-store" }
    );

    if (!opsRes.ok) {
      return NextResponse.json(
        { error: "Could not read transaction operations" },
        { status: 502 }
      );
    }

    const opsJson = await opsRes.json();

    const records = (opsJson._embedded?.records ?? []) as Array<{
      type: string;
      transaction_successful?: boolean;
      parameters?: Array<{ type: string; value: string }>;
    }>;

    if (
      records.length !== 1 ||
      records[0].type !== "invoke_host_function" ||
      records[0].transaction_successful === false
    ) {
      return NextResponse.json(
        { error: "Not a successful contract call" },
        { status: 422 }
      );
    }

    const params = records[0].parameters ?? [];

    const decoded = params.map((item) =>
      scValToNative(xdr.ScVal.fromXDR(item.value, "base64"))
    );

    const target = String(decoded[0]);
    const method = String(decoded[1]);

    if (target !== CONTRACT_ID) {
      return NextResponse.json(
        { error: "Transaction belongs to another contract" },
        { status: 422 }
      );
    }

    const expectedLengths: Record<string, number> = {
      deposit: 5,
      verify_goal: 4,
      release: 3,
    };

    if (!expectedLengths[method] || params.length !== expectedLengths[method]) {
      return NextResponse.json(
        { error: "Unsupported contract method or invalid arguments" },
        { status: 422 }
      );
    }

    const goalId = Number(decoded[2]);

    if (!Number.isSafeInteger(goalId) || goalId <= 0) {
      return NextResponse.json(
        { error: "Invalid goal ID" },
        { status: 422 }
      );
    }

    const goal = await getGoal(goalId);

    if (method === "deposit") {
      const donor = String(decoded[3]);
      const amount = BigInt(decoded[4]);

      if (amount <= BigInt(0)) {
        return NextResponse.json(
          { error: "Invalid deposit amount" },
          { status: 422 }
        );
      }

      const xlm =
        `${amount / STROOPS_PER_XLM}.` +
        `${(amount % STROOPS_PER_XLM).toString().padStart(7, "0")}`;

      const donation = await prisma.$transaction(async (db) => {
        const createdDonation = await db.donation.create({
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
            entityId: createdDonation.id,
            actorId: donor,
            details: {
              goalId,
              amountStroops: amount.toString(),
              network: "testnet",
            },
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

        return createdDonation;
      });

      return NextResponse.json(
        { status: "recorded", action: "deposit", donationId: donation.id },
        { status: 201 }
      );
    }

    if (method === "verify_goal") {
      const verifier = String(decoded[3]);

      if (verifier !== String(goal.verifier) || !goal.verified) {
        return NextResponse.json(
          { error: "Verification does not match the on-chain goal state" },
          { status: 422 }
        );
      }

      const audit = await prisma.auditEvent.create({
        data: {
          action: "GOAL_VERIFIED",
          entityType: "Goal",
          entityId: String(goalId),
          actorId: verifier,
          details: {
            goalId,
            network: "testnet",
          },
        },
      });

      await prisma.blockchainEvidence.create({
        data: {
          auditEventId: audit.id,
          network: "stellar-testnet",
          transactionHash: hash,
          contractAddress: CONTRACT_ID,
        },
      });

      return NextResponse.json(
        { status: "recorded", action: "verify_goal" },
        { status: 201 }
      );
    }

    if (method === "release") {
      if (!goal.verified || !goal.released) {
        return NextResponse.json(
          { error: "Release does not match the on-chain goal state" },
          { status: 422 }
        );
      }

      const audit = await prisma.auditEvent.create({
        data: {
          action: "FUNDS_RELEASED",
          entityType: "Goal",
          entityId: String(goalId),
          details: {
            goalId,
            amountStroops: goal.total_raised.toString(),
            beneficiary: String(goal.beneficiary),
            network: "testnet",
          },
        },
      });

      await prisma.blockchainEvidence.create({
        data: {
          auditEventId: audit.id,
          network: "stellar-testnet",
          transactionHash: hash,
          contractAddress: CONTRACT_ID,
        },
      });

      return NextResponse.json(
        { status: "recorded", action: "release" },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: "Unsupported contract method" },
      { status: 422 }
    );
  } catch (error) {
    console.error("Evidence registration failed:", error);

    return NextResponse.json(
      { error: "Could not record blockchain evidence" },
      { status: 500 }
    );
  }
}
