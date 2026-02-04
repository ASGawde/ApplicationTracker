import { NextRequest, NextResponse } from "next/server";
import { extractFromText, extractFromHtml } from "@/lib/extraction";

const BLOCKED_DOMAINS = ["linkedin.com", "indeed.com", "glassdoor.com"];

export async function POST(req: NextRequest) {
  try {
    const { jobUrl, jdText } = await req.json();

    // If JD text provided, extract from it
    if (jdText && jdText.trim()) {
      const result = extractFromText(jdText);
      return NextResponse.json({
        company: result.company,
        position: result.position,
        jobUrl: jobUrl || "",
        jdRaw: jdText,
      });
    }

    // If URL provided, fetch and extract
    if (jobUrl && jobUrl.trim()) {
      const url = new URL(jobUrl);
      const domain = url.hostname.replace("www.", "");

      // Check blocked domains
      if (BLOCKED_DOMAINS.some((d) => domain.includes(d))) {
        return NextResponse.json(
          { error: `Can't read ${domain} automatically — please paste the job description text.` },
          { status: 400 }
        );
      }

      // Fetch the page
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      let html: string;
      try {
        const res = await fetch(jobUrl, {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            Accept: "text/html,application/xhtml+xml",
          },
        });
        clearTimeout(timeout);

        if (!res.ok) {
          return NextResponse.json(
            { error: `Failed to fetch URL (${res.status}). Try pasting the job description instead.` },
            { status: 400 }
          );
        }

        html = await res.text();
      } catch (e: any) {
        clearTimeout(timeout);
        if (e.name === "AbortError") {
          return NextResponse.json({ error: "Request timed out. Please paste the job description instead." }, { status: 400 });
        }
        return NextResponse.json({ error: "Could not fetch URL. Please paste the job description instead." }, { status: 400 });
      }

      const result = extractFromHtml(html, jobUrl);
      return NextResponse.json({
        company: result.company,
        position: result.position,
        jobUrl: jobUrl,
        jdRaw: result.textContent,
      });
    }

    return NextResponse.json({ error: "Please provide a job URL or job description text." }, { status: 400 });
  } catch (e: any) {
    console.error("Extract error:", e);
    return NextResponse.json({ error: e.message || "Extraction failed" }, { status: 500 });
  }
}
