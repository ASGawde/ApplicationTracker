import { Client } from "@notionhq/client";

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const DATABASE_ID = process.env.NOTION_DB_ID!;

type CreatePageInput = {
  company: string;
  position: string;
  jobUrl: string;
  referral: boolean;
  tailored: boolean; // Not used - property doesn't exist in your DB
};

export async function createNotionPage(input: CreatePageInput) {
  const { company, position, jobUrl, referral } = input;

  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split("T")[0];

  // Build properties object matching YOUR schema:
  // - Company = title
  // - Position = rich_text
  // - Referral? = select (Yes/No)
  // - Tailored resume = does not exist
  const properties: Record<string, any> = {
    // Company is the title property
    Company: {
      title: [{ text: { content: company } }],
    },
    // Position is rich_text
    Position: {
      rich_text: [{ text: { content: position } }],
    },
    // Stage is select
    Stage: {
      select: { name: "Applied" },
    },
    // Apply date is date
    "Apply date": {
      date: { start: today },
    },
    // Job URL is url
    "Job URL": {
      url: jobUrl || null,
    },
    // Referral? is select (Yes/No)
    "Referral?": {
      select: { name: referral ? "Yes" : "No" },
    },
  };

  try {
    const response = await notion.pages.create({
      parent: { database_id: DATABASE_ID },
      properties,
    });

    // Extract page URL
    const pageUrl = `https://notion.so/${response.id.replace(/-/g, "")}`;

    return {
      id: response.id,
      url: pageUrl,
    };
  } catch (error: any) {
    // Handle "Applied" not existing in Stage select
    if (error.code === "validation_error" && error.message?.includes("Stage")) {
      delete properties.Stage;
      const response = await notion.pages.create({
        parent: { database_id: DATABASE_ID },
        properties,
      });
      const pageUrl = `https://notion.so/${response.id.replace(/-/g, "")}`;
      return { id: response.id, url: pageUrl };
    }

    // Handle Referral? select options not having Yes/No
    if (error.code === "validation_error" && error.message?.includes("Referral")) {
      delete properties["Referral?"];
      const response = await notion.pages.create({
        parent: { database_id: DATABASE_ID },
        properties,
      });
      const pageUrl = `https://notion.so/${response.id.replace(/-/g, "")}`;
      return { id: response.id, url: pageUrl };
    }

    console.error("Notion error:", error.message);
    throw new Error(`Notion API error: ${error.message}`);
  }
}