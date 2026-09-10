"use client";

import { useEffect, useState } from "react";
import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  MapPin,
  Target,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

interface Prediction {
  id: string;
  geohash: string | null;
  predicted_category: string | null;
  base_confidence: number;
  final_weight: number;
  latitude: number;
  longitude: number;
  target_date: string;
  status: string;
  metadata: {
    reason?: string;
    source?: string;
    confidence_threshold?: number;
  } | null;
}

interface PredictionMetrics {
  active: number;
  verified: number;
  missed: number;
  accuracy: number | null;
  calibrationMultiplier: number;
  threshold: number;
}

export function PredictedHotspots() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [metrics, setMetrics] = useState<PredictionMetrics | null>(null);
  const [feedbackStatement, setFeedbackStatement] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchPredictions() {
      try {
        const response = await fetch(
          "/api/predicted-hotspots?status=active&limit=3",
        );
        const data = await response.json();

        if (!mounted || !data.success) {
          return;
        }

        setPredictions(data.predictions || []);
        setMetrics(data.metrics || null);
        setFeedbackStatement(data.feedbackStatement || "");
      } catch (error) {
        console.error("Failed to fetch predicted hotspots", error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchPredictions();
    const interval = window.setInterval(fetchPredictions, 30000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  if (loading || predictions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <BrainCircuit className="h-4 w-4 text-[#9FA99D]" />
        <h3 className="font-serif text-lg font-medium text-[#EBE7DF]">
          Algorithmic Predictions & Hotspots
        </h3>
      </div>

      {metrics && (
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <div className="p-4 bg-[#232B25] border border-[#333D35]">
            <div className="text-xs text-[#9FA99D]">Active Hotspots</div>
            <div className="text-2xl font-serif text-[#EBE7DF] mt-1 font-normal font-mono">
              {metrics.active}
            </div>
          </div>
          <div className="p-4 bg-[#232B25] border border-[#333D35]">
            <div className="text-xs text-[#9FA99D]">Verified Field Hits</div>
            <div className="text-2xl font-serif text-[#EBE7DF] mt-1 font-normal font-mono">
              {metrics.verified}
            </div>
          </div>
          <div className="p-4 bg-[#232B25] border border-[#333D35]">
            <div className="text-xs text-[#9FA99D]">Missed Anomalies</div>
            <div className="text-2xl font-serif text-[#EBE7DF] mt-1 font-normal font-mono">
              {metrics.missed}
            </div>
          </div>
          <div className="p-4 bg-[#232B25] border border-[#333D35]">
            <div className="text-xs text-[#9FA99D]">Calibration Accuracy</div>
            <div className="text-2xl font-serif text-[#EBE7DF] mt-1 font-normal font-mono">
              {metrics.accuracy !== null ? `${metrics.accuracy}%` : "N/A"}
            </div>
          </div>
        </div>
      )}

      {feedbackStatement && (
        <p className="text-xs text-[#9FA99D] italic">{feedbackStatement}</p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {predictions.map((prediction) => {
          const wasteType = prediction.predicted_category || "mixed";
          const cat = getCategoryToken(wasteType);
          return (
            <div
              key={prediction.id}
              className="p-4 bg-[#232B25] border border-[#333D35] flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <span
                    className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono border"
                    style={{
                      borderColor: cat.color,
                      color: cat.color,
                      backgroundColor: `${cat.color}15`,
                    }}
                  >
                    {Math.round(prediction.base_confidence * 100)}% confidence
                  </span>
                  <TrendingUp className="h-3.5 w-3.5 text-[#9FA99D]" />
                </div>
                <h4 className="font-serif text-base text-[#EBE7DF] mt-2.5 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#9FA99D]" />
                  {cat.name} Hotspot
                </h4>
                <p className="text-xs text-[#9FA99D] mt-1.5 line-clamp-2 leading-relaxed">
                  {prediction.metadata?.reason ||
                    "Deterministic hotspot scoring identified clustered repeat waste activity."}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#333D35] space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#9FA99D]">
                  <span className="flex items-center gap-1">
                    <Target className="h-3 w-3" />
                    weight {prediction.final_weight.toFixed(2)}kg
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(prediction.target_date).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-[#9FA99D]">
                  <span>hash: {prediction.geohash || "n/a"}</span>
                  <span className="capitalize">{prediction.metadata?.source || "deterministic"}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {metrics && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#9FA99D]">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#5B7B54]" />
            Closed-loop calibration
          </span>
          <span className="flex items-center gap-1.5">
            <XCircle className="h-3.5 w-3.5 text-[#9FA99D]" />
            Threshold {Math.round(metrics.threshold * 100)}%
          </span>
          <span className="flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#9FA99D]" />
            Multiplier ×{metrics.calibrationMultiplier.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}
