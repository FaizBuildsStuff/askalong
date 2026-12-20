import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { disabled: true, message: "Safepay billing is temporarily disabled." },
    { status: 410 }
  );
}
