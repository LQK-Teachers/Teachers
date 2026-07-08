"use client";

import { useState } from "react";
import SiteNav from "@/components/SiteNav";

// Free tool mirroring MajelisNote's "Nisab" calculator.
// Nisab = 85 g of gold; zakat = 2.5 % of zakatable wealth held one lunar year.
export default function NisabPage() {
  const [goldPrice, setGoldPrice] = useState("");
  const [wealth, setWealth] = useState("");

  const gp = parseFloat(goldPrice) || 0;
  const w = parseFloat(wealth) || 0;
  const nisab = gp * 85;
  const due = nisab > 0 && w >= nisab;
  const zakat = due ? w * 0.025 : 0;

  return (
    <main>
      <SiteNav />
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="text-2xl font-bold">Nisab & Zakat Calculator</h1>
        <p className="mt-1 text-sm text-slate-500">
          Nisab is 85 g of gold. If your zakatable wealth has stayed above nisab
          for one lunar year (hawl), zakat of 2.5% is due.
        </p>

        <div className="mt-8 space-y-4">
          <label className="block">
            <span className="text-sm font-medium">Current gold price per gram (your currency)</span>
            <input
              type="number"
              min="0"
              value={goldPrice}
              onChange={(e) => setGoldPrice(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">
              Your zakatable wealth (cash, savings, gold, trade goods)
            </span>
            <input
              type="number"
              min="0"
              value={wealth}
              onChange={(e) => setWealth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
        </div>

        {gp > 0 && (
          <div className="mt-8 rounded-2xl border border-brand-200 bg-brand-50 p-6">
            <p className="text-sm">
              Nisab threshold:{" "}
              <span className="font-bold">{nisab.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </p>
            {w > 0 && (
              <p className="mt-2 text-sm">
                {due ? (
                  <>
                    Your wealth is above nisab. If held for a full hawl, zakat due:{" "}
                    <span className="text-lg font-bold text-brand-800">
                      {zakat.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </span>
                  </>
                ) : (
                  "Your wealth is below nisab — no zakat is due."
                )}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Educational tool only — consult a scholar for your specific situation.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
