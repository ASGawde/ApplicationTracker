"use client";
import { useState } from "react";

type ExtractedData = {
  company: string;
  position: string;
  jobUrl: string;
  jdRaw: string;
};

export default function Home() {
  const [jobUrl, setJobUrl] = useState("");
  const [jdText, setJdText] = useState("");
  const [referral, setReferral] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ id: string; url: string } | null>(null);

  const handleExtract = async () => {
    if (!jobUrl && !jdText) {
      setError("Please provide a job URL or paste the job description.");
      return;
    }
    setLoading(true);
    setError("");
    setSuccess(null);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobUrl: jobUrl.trim(), jdText: jdText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      setExtracted(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!extracted) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/notion/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: extracted.company,
          position: extracted.position,
          jobUrl: extracted.jobUrl,
          referral,
          tailored: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setSuccess({ id: data.id, url: data.url });
      setExtracted(null);
      setJobUrl("");
      setJdText("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">JobTracker</h1>
        <p className="text-gray-600 mb-8">Extract job details and save to Notion</p>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-green-700 font-medium">Saved to Notion!</p>
            <a href={success.url} target="_blank" rel="noopener noreferrer" className="text-green-600 underline text-sm">
              Open in Notion →
            </a>
          </div>
        )}

        {!extracted ? (
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Job URL</label>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://boards.greenhouse.io/company/jobs/123"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">LinkedIn/Indeed may be blocked — paste JD text instead</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Or paste job description</label>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={6}
                placeholder="Paste the full job description here..."
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={referral} onChange={(e) => setReferral(e.target.checked)} className="w-4 h-4 rounded" />
                <span className="text-sm text-gray-700">Referral?</span>
              </label>
            </div>

            <button
              onClick={handleExtract}
              disabled={loading}
              className="w-full py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? "Extracting..." : "Extract Details"}
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">Review & Edit</h2>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
              <input
                type="text"
                value={extracted.company}
                onChange={(e) => setExtracted({ ...extracted, company: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Position</label>
              <input
                type="text"
                value={extracted.position}
                onChange={(e) => setExtracted({ ...extracted, position: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Job URL</label>
              <input
                type="url"
                value={extracted.jobUrl}
                onChange={(e) => setExtracted({ ...extracted, jobUrl: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={referral} onChange={(e) => setReferral(e.target.checked)} className="w-4 h-4 rounded" />
                <span className="text-sm text-gray-700">Referral?</span>
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setExtracted(null)}
                className="flex-1 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition"
              >
                Back
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
              >
                {saving ? "Saving..." : "Save to Notion"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}