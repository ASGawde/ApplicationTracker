import { NextRequest, NextResponse } from "next/server";
import { createNotionPage } from "@/lib/notion";

export async function POST(req: NextRequest) {
  try {
    const { company, position, jobUrl, referral, tailored } = await req.json();

    if (!position) {
      return NextResponse.json({ error: "Position is required" }, { status: 400 });
    }

    const result = await createNotionPage({
      company: company || "Unknown Company",
      position,
      jobUrl: jobUrl || "",
      referral: Boolean(referral),
      tailored: Boolean(tailored),
    });

    return NextResponse.json(result);
  } catch (e: any) {
    console.error("Notion create error:", e);
    return NextResponse.json(
      { error: e.message || "Failed to create Notion page" },
      { status: 500 }
    );
  }
}
