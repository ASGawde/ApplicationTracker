// Extraction utilities for job postings

type ExtractionResult = {
  company: string;
  position: string;
  textContent?: string;
};

// Common patterns for position titles
const POSITION_PATTERNS = [
  /(?:job\s*title|position|role)\s*[:\-–]\s*(.+)/i,
  /(?:we(?:'re| are) (?:looking for|hiring|seeking)(?: an?| the)?)\s+(.+?)(?:\.|,|to join)/i,
  /^(.+?(?:engineer|developer|manager|designer|analyst|scientist|director|lead|specialist|coordinator|associate|intern|consultant).*)$/im,
];

// Common patterns for company names
const COMPANY_PATTERNS = [
  /(?:company|employer|organization)\s*[:\-–]\s*(.+)/i,
  /(?:about|join)\s+(.+?)(?:\.|,|\s+is\s+)/i,
  /(?:at|@)\s+([A-Z][A-Za-z0-9\s&]+?)(?:\.|,|\s+we|\s+is|\s+are)/,
];

// ATS-specific extractors
const ATS_EXTRACTORS: Record<string, (html: string) => Partial<ExtractionResult>> = {
  greenhouse: (html) => {
    const position = html.match(/<h1[^>]*class="[^"]*app-title[^"]*"[^>]*>([^<]+)/i)?.[1]?.trim();
    const company = html.match(/<span[^>]*class="[^"]*company-name[^"]*"[^>]*>([^<]+)/i)?.[1]?.trim()
      || html.match(/boards\.greenhouse\.io\/([^\/]+)/i)?.[1]?.replace(/-/g, " ");
    return { position, company };
  },
  lever: (html) => {
    const position = html.match(/<h2[^>]*>([^<]+)<\/h2>/i)?.[1]?.trim();
    const company = html.match(/jobs\.lever\.co\/([^\/]+)/i)?.[1]?.replace(/-/g, " ");
    return { position, company };
  },
  ashby: (html) => {
    const position = html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim();
    const company = html.match(/jobs\.ashbyhq\.com\/([^\/]+)/i)?.[1]?.replace(/-/g, " ");
    return { position, company };
  },
  workday: (html) => {
    const position = html.match(/<h2[^>]*data-automation-id="jobPostingHeader"[^>]*>([^<]+)/i)?.[1]?.trim();
    const company = html.match(/([^.]+)\.wd\d+\.myworkdayjobs/i)?.[1]?.trim();
    return { position, company };
  },
};

function detectATS(html: string, url: string): string | null {
  if (url.includes("greenhouse.io") || html.includes("greenhouse")) return "greenhouse";
  if (url.includes("lever.co")) return "lever";
  if (url.includes("ashbyhq.com")) return "ashby";
  if (url.includes("myworkdayjobs.com")) return "workday";
  return null;
}

function extractJsonLd(html: string): Partial<ExtractionResult> {
  const match = html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return {};
  
  try {
    const data = JSON.parse(match[1]);
    const job = Array.isArray(data) ? data.find((d) => d["@type"] === "JobPosting") : data;
    if (job?.["@type"] === "JobPosting") {
      return {
        position: job.title,
        company: typeof job.hiringOrganization === "string" 
          ? job.hiringOrganization 
          : job.hiringOrganization?.name,
      };
    }
  } catch {}
  return {};
}

function extractMetaTags(html: string): Partial<ExtractionResult> {
  const ogTitle = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i)?.[1];
  const ogSiteName = html.match(/<meta[^>]*property="og:site_name"[^>]*content="([^"]+)"/i)?.[1];
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
  
  return {
    position: ogTitle || title,
    company: ogSiteName,
  };
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#?\w+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractWithPatterns(text: string): Partial<ExtractionResult> {
  let position: string | undefined;
  let company: string | undefined;

  for (const pattern of POSITION_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      position = match[1].trim().slice(0, 100);
      break;
    }
  }

  for (const pattern of COMPANY_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      company = match[1].trim().slice(0, 100);
      break;
    }
  }

  return { position, company };
}

export function extractFromHtml(html: string, url: string): ExtractionResult {
  const textContent = stripHtml(html);
  
  // Try ATS-specific extraction first
  const ats = detectATS(html, url);
  if (ats && ATS_EXTRACTORS[ats]) {
    const atsResult = ATS_EXTRACTORS[ats](html);
    if (atsResult.position && atsResult.company) {
      return { ...atsResult, textContent } as ExtractionResult;
    }
  }

  // Try JSON-LD
  const jsonLd = extractJsonLd(html);
  if (jsonLd.position && jsonLd.company) {
    return { ...jsonLd, textContent } as ExtractionResult;
  }

  // Try meta tags
  const meta = extractMetaTags(html);
  
  // Try pattern matching on text
  const patterns = extractWithPatterns(textContent);

  return {
    position: jsonLd.position || meta.position || patterns.position || "Unknown Position",
    company: jsonLd.company || meta.company || patterns.company || "Unknown Company",
    textContent,
  };
}

export function extractFromText(text: string): ExtractionResult {
  const patterns = extractWithPatterns(text);
  
  // Also try to find company/position in first few lines
  const lines = text.split("\n").filter((l) => l.trim()).slice(0, 10);
  
  let position = patterns.position;
  let company = patterns.company;

  // First non-empty line might be position or company
  if (!position && lines[0]) {
    const firstLine = lines[0].trim();
    if (firstLine.length < 100 && /engineer|developer|manager|designer|analyst|scientist|director|lead|intern/i.test(firstLine)) {
      position = firstLine;
    }
  }

  // Look for "at Company" or "Company is hiring"
  if (!company) {
    for (const line of lines) {
      const atMatch = line.match(/\bat\s+([A-Z][A-Za-z0-9\s&]+)/);
      if (atMatch) {
        company = atMatch[1].trim();
        break;
      }
    }
  }

  return {
    position: position || "Unknown Position",
    company: company || "Unknown Company",
  };
}
