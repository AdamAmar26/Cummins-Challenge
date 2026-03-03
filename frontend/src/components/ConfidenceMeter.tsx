interface Props {
  confidence: number  // 0.0 – 1.0
  showLabel?: boolean
}

export function ConfidenceMeter({ confidence, showLabel = true }: Props) {
  const pct = Math.round(confidence * 100)
  const color =
    pct >= 80 ? 'bg-green-500' : pct >= 60 ? 'bg-amber-400' : 'bg-red-500'
  const textColor =
    pct >= 80 ? 'text-green-700' : pct >= 60 ? 'text-amber-700' : 'text-red-700'

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-gray-500">AI Confidence</span>
          <span className={`text-sm font-bold ${textColor}`}>{pct}%</span>
        </div>
      )}
      <div
        className="h-3 w-full rounded-full bg-gray-200 overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`AI confidence: ${pct}%`}
      >
        <div
          className={`h-3 rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {pct < 80 && (
        <p className="mt-1 text-xs text-red-600 font-medium">
          ⚠ Below 80% threshold — supervisor approval required
        </p>
      )}
    </div>
  )
}
