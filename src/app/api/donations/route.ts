import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const VALID_UNITS = [
  "unidad", "kg", "g", "litro", "ml", "paquete", "bulto",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid donation data." },
        { status: 400 }
      );
    }

    const donorName =
      typeof body.donorName === "string"
        ? body.donorName.trim().slice(0, 120) || null
        : null;

    const description =
      typeof body.description === "string"
        ? body.description.trim().slice(0, 500) || null
        : null;

    if (body.type === "dinero") {
      const amount = String(body.amount ?? "");
      const currency = String(body.currency ?? "").toUpperCase();

      if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
        return NextResponse.json(
          { error: "Amount must be a positive monetary value." },
          { status: 400 }
        );
      }

      if (!/^[A-Z]{3}$/.test(currency)) {
        return NextResponse.json(
          { error: "Currency must be a valid three-letter code." },
          { status: 400 }
        );
      }

      const donation = await prisma.donation.create({
        data: {
          type: "CASH",
          donorName,
          description,
          amount: new Prisma.Decimal(amount),
          currency,
        },
      });

      return NextResponse.json(
        { message: "Donation registered.", donation },
        { status: 201 }
      );
    }

    if (body.type === "especie") {
      const itemName =
        typeof body.itemName === "string" ? body.itemName.trim() : "";

      const quantity = String(body.quantity ?? "");
      const unit = String(body.unit ?? "");

      if (!itemName || itemName.length > 150) {
        return NextResponse.json(
          { error: "A valid item name is required." },
          { status: 400 }
        );
      }

      if (!/^\d+(\.\d{1,3})?$/.test(quantity) || Number(quantity) <= 0) {
        return NextResponse.json(
          { error: "Quantity must be positive." },
          { status: 400 }
        );
      }

      if (!VALID_UNITS.includes(unit)) {
        return NextResponse.json(
          { error: "Invalid measurement unit." },
          { status: 400 }
        );
      }

      const donation = await prisma.donation.create({
        data: {
          type: "IN_KIND",
          donorName,
          description,
          items: {
            create: {
              itemName,
              quantity: new Prisma.Decimal(quantity),
              unit,
            },
          },
        },
        include: {
          items: true,
        },
      });

      return NextResponse.json(
        { message: "In-kind donation registered.", donation },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: "Donation type must be dinero or especie." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to register donation." },
      { status: 500 }
    );
  }
}