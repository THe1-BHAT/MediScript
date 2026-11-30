"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ClarificationFlagRecord } from "@/lib/schemas";

type FilterStatus = "open" | "resolved" | "all";

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  kn: "ಕನ್ನಡ (Kannada)",
};

const QUICK_RESOLVE_NOTES = [
  "Called patient & confirmed",
  "Spoke with caregiver",
  "Clarified at clinic counter",
];

export default function DoctorClarificationsPage() {
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("open");
  const [items, setItems] = useState<ClarificationFlagRecord[]>([]);
  const [allCounts, setAllCounts] = useState({ open: 0, resolved: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFlags = useCallback(async (filter: FilterStatus) => {
    setLoading(true);
    setError(null);
    setUnauthorized(false);
    try {
      const [filteredRes, allRes] = await Promise.all([
        fetch(`/api/clarifications?status=${filter}`),
        fetch("/api/clarifications?status=all"),
      ]);
      if (filteredRes.status === 401 || allRes.status === 401) {
        setUnauthorized(true);
        return;
      }
      if (!filteredRes.ok || !allRes.ok) {
        throw new Error("Failed to load clarification queue.");
      }
      const filteredData = (await filteredRes.json()) as {
        items: ClarificationFlagRecord[];
      };
      const allData = (await allRes.json()) as {
        items: ClarificationFlagRecord[];
      };
      setItems(filteredData.items);
      const openCount = allData.items.filter((i) => i.resolvedAt === null).length;
      setAllCounts({
        open: openCount,
        resolved: allData.items.length - openCount,
        total: allData.items.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load flags.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFlags(statusFilter);
  }, [statusFilter, loadFlags]);

  async function handleResolve(flagId: string) {
    setResolvingId(flagId);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/clarifications/${flagId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolutionNote: notes[flagId] || "" }),
      });
      if (!res.ok) throw new Error("Failed to resolve clarification flag.");
      setToast("Clarification flag marked as resolved.");
      await loadFlags(statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve.");
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F0FDFA] text-[#1E3A5F]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-[#0F766E] hover:underline"
            >
              ← MediScript AI
            </Link>
            <h1 className="mt-1 text-xl font-bold text-[#1E3A5F] sm:text-2xl">
              Doctor Clarification Queue
            </h1>
            <p className="text-sm text-slate-600">
              Review patient teach-back mismatches and unclear responses. AI
              never alters prescriptions.
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            {(["open", "resolved", "all"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`min-h-[44px] flex-1 rounded-lg px-4 py-2 text-sm font-semibold capitalize transition sm:flex-none ${
                  statusFilter === tab
                    ? "bg-[#0F766E] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Summary KPI Strip */}
        <section className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase text-[#D97706]">
              Open Flags
            </p>
            <p className="mt-1 text-2xl font-bold text-[#1E3A5F]">
              {allCounts.open}
            </p>
          </div>
          <div className="rounded-xl border border-green-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase text-[#15803D]">
              Resolved
            </p>
            <p className="mt-1 text-2xl font-bold text-[#1E3A5F]">
              {allCounts.resolved}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total
            </p>
            <p className="mt-1 text-2xl font-bold text-[#1E3A5F]">
              {allCounts.total}
            </p>
          </div>
        </section>

        {toast && (
          <div className="mb-5 rounded-xl border border-green-300 bg-[#DCFCE7] px-4 py-3 text-sm font-semibold text-[#15803D]">
            ✓ {toast}
          </div>
        )}

        {unauthorized && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-[#FEF3C7] px-5 py-4 text-sm font-medium text-[#1E3A5F]">
            <span>Please sign in as a clinician to view your clarification queue.</span>
            <Link
              href="/login"
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-bold text-white"
            >
              Sign in →
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#B91C1C]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
            Loading clarification flags...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <p className="text-lg font-bold text-[#1E3A5F]">
              No {statusFilter === "all" ? "" : statusFilter} clarification flags
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Patient teach-back mismatches or low-confidence audio responses
              will appear here for your review.
            </p>
            <Link
              href="/p/demo-token"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-[#0F766E] px-4 py-2 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
            >
              Try Patient Teach-Back Demo →
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {items.map((flag) => {
              const isResolved = flag.resolvedAt !== null;
              return (
                <article
                  key={flag.flagId}
                  className={`rounded-2xl border bg-white p-5 shadow-xs sm:p-6 ${
                    isResolved ? "border-slate-200" : "border-[#D97706]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg font-bold text-[#1E3A5F]">
                        {flag.patientDisplayName}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        Field: {flag.field}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                        {LANGUAGE_LABELS[flag.teachBackLanguage] ||
                          flag.teachBackLanguage}
                      </span>
                      {flag.confidence !== null ? (
                        <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#D97706]">
                          {Math.round(flag.confidence * 100)}% match confidence
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#D97706]">
                          Unable to assess — audio unclear
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        isResolved
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEF3C7] text-[#D97706]"
                      }`}
                    >
                      {isResolved ? "Resolved" : "Needs Clarification"}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-[#F0FDFA] p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#0F766E]">
                        Doctor-Approved Instruction
                      </p>
                      <p className="mt-1.5 break-words text-base text-[#1E3A5F]">
                        {flag.approvedValue}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-[#FEF3C7]/40 p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#D97706]">
                        Patient Said (Teach-Back)
                      </p>
                      <p className="mt-1.5 break-words text-base text-[#1E3A5F]">
                        “{flag.patientValue}”
                      </p>
                    </div>
                  </div>

                  {isResolved ? (
                    <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                      <span className="font-semibold">Resolution note:</span>{" "}
                      {flag.resolutionNote || "Marked resolved without note."}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {QUICK_RESOLVE_NOTES.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              setNotes((prev) => ({
                                ...prev,
                                [flag.flagId]: preset,
                              }))
                            }
                            className="min-h-[36px] rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          type="text"
                          value={notes[flag.flagId] || ""}
                          onChange={(e) =>
                            setNotes((prev) => ({
                              ...prev,
                              [flag.flagId]: e.target.value,
                            }))
                          }
                          placeholder="Optional resolution note..."
                          className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#1E3A5F] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
                        />
                        <button
                          type="button"
                          disabled={resolvingId === flag.flagId}
                          onClick={() => handleResolve(flag.flagId)}
                          className="min-h-[44px] rounded-xl bg-[#0F766E] px-5 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-[#0d655e] disabled:opacity-50"
                        >
                          {resolvingId === flag.flagId
                            ? "Resolving..."
                            : "Mark Resolved"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
