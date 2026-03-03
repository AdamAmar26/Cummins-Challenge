interface Props {
  confidence: number  // 0.0 – 1.0
  showLabel?: boolean
}

export function ConfidenceMeter({ confidence, showLabel = true }: Props) {
  const pct = Math.round(confidence * 100)
  const color =
    pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500'
  const textColor =
    pct >= 80 ? 'text-emerald-800' : pct >= 60 ? 'text-amber-800' : 'text-rose-800'

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.11em] text-slate-500">AI Confidence</span>
          <span className={`text-sm font-bold ${textColor}`}>{pct}%</span>
        </div>
      )}
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`AI confidence: ${pct}%`}
      >
        <div
          className={`h-2.5 rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {pct < 80 && (
        <p className="mt-1 text-xs font-medium text-rose-700">
          Below 80% threshold: supervisor approval required
        </p>
      )}
    </div>
  )
}
