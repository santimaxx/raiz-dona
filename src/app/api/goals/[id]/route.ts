import { getGoal } from "@/lib/stellar";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return Response.json({ error: "Invalid goal id" }, { status: 400 });

  try {
    const goal = await getGoal(Number(id));
    // JSON can't hold BigInt, so send those values as strings
    const body = JSON.stringify(goal, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    return new Response(body, { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not read goal" }, { status: 502 });
  }
}