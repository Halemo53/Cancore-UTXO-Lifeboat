import type { EconomicParams } from '../types/canton';
import { calculateMinCcForRunway, formatCc } from '../utils/lifeboatMath';

interface FeeModelSectionProps {
  params: EconomicParams;
}

export function FeeModelSection({ params }: FeeModelSectionProps) {
  const ccFor30d = calculateMinCcForRunway(
    30,
    params.ccUsdPrice,
    params.annualHoldingFeeUsdPerUtxo,
  );
  const ccFor365d = calculateMinCcForRunway(
    365.25,
    params.ccUsdPrice,
    params.annualHoldingFeeUsdPerUtxo,
  );

  return (
    <section
      id="fee-model"
      aria-label="Canton holding fee and Amulet_ExpireV2 specification"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-2">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Canton Coin Holding Fee Mechanics
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Every active <code className="font-mono text-xs text-[var(--text-primary)]">Amulet</code>{' '}
            UTXO accrues a fixed holding fee per network round regardless of face
            value. When accrued fees exceed the contract balance, Super Validators
            can expire it via{' '}
            <code className="font-mono text-xs text-[var(--text-primary)]">Amulet_ExpireV2</code>,
            permanently burning the coins. Merging small UTXOs into one consolidated
            contract reduces annual holding fee overhead proportionally.
          </p>
        </div>

        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[var(--border)] pt-4 lg:pt-0 lg:pl-6 space-y-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
              Lifetime Formula
            </p>
            <p className="mt-1.5 rounded-lg bg-stone-50 dark:bg-stone-900 border border-[var(--border)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] overflow-x-auto">
              lifetimeDays = (utxo_cc × ${params.ccUsdPrice} × 365.25) / $
              {params.annualHoldingFeeUsdPerUtxo.toFixed(2)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                30-Day Survival Floor
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {formatCc(ccFor30d)} CC
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                1-Year Survival Floor
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {formatCc(ccFor365d)} CC
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
