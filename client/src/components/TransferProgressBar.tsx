import { useState, useEffect } from "react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, Clock, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransferStep {
  id: string;
  label: string;
  status: "pending" | "processing" | "completed" | "failed";
  details?: string;
}

interface TransferProgressBarProps {
  isVisible: boolean;
  transferType: "single" | "bulk";
  totalTransfers: number;
  completedTransfers: number;
  currentStep: string;
  steps: TransferStep[];
  onClose?: () => void;
}

export default function TransferProgressBar({
  isVisible,
  transferType,
  totalTransfers,
  completedTransfers,
  currentStep,
  steps,
  onClose
}: TransferProgressBarProps) {
  const [progress, setProgress] = useState(0);
  const [animatedProgress, setAnimatedProgress] = useState(0);

  useEffect(() => {
    if (totalTransfers > 0) {
      const newProgress = Math.min((completedTransfers / totalTransfers) * 100, 100);
      setProgress(newProgress);
      
      // Smooth animation
      const timer = setTimeout(() => {
        setAnimatedProgress(newProgress);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [completedTransfers, totalTransfers]);

  const getStepIcon = (step: TransferStep) => {
    switch (step.status) {
      case "completed":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "processing":
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case "failed":
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStepStyle = (step: TransferStep) => {
    switch (step.status) {
      case "completed":
        return "text-green-700 bg-green-50 border-green-200 dark:text-green-300 dark:bg-green-950 dark:border-green-800";
      case "processing":
        return "text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950 dark:border-blue-800 animate-pulse";
      case "failed":
        return "text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950 dark:border-red-800";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-gray-950 dark:border-gray-800";
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl mx-auto shadow-2xl border-2">
        <CardContent className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {transferType === "bulk" ? "Bulk Transfer Progress" : "Transfer Progress"}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {transferType === "bulk" 
                  ? `Processing ${totalTransfers} transfers...`
                  : "Processing your transfer..."
                }
              </p>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                ×
              </button>
            )}
          </div>

          {/* Progress Bar */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {transferType === "bulk" 
                  ? `${completedTransfers} of ${totalTransfers} completed`
                  : currentStep
                }
              </span>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                {Math.round(animatedProgress)}%
              </span>
            </div>
            <Progress 
              value={animatedProgress} 
              className="h-3 bg-gray-200 dark:bg-gray-800"
            />
          </div>

          {/* Steps */}
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className={cn(
                  "flex items-center space-x-3 p-3 rounded-lg border transition-all duration-300",
                  getStepStyle(step)
                )}
              >
                <div className="flex-shrink-0">
                  {getStepIcon(step)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium truncate">
                      {step.label}
                    </p>
                    <span className="text-xs opacity-75 ml-2">
                      {index + 1}/{steps.length}
                    </span>
                  </div>
                  {step.details && (
                    <p className="text-xs opacity-75 mt-1 truncate">
                      {step.details}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Footer Stats */}
          {transferType === "bulk" && (
            <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {steps.filter(s => s.status === "completed").length}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">Completed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {steps.filter(s => s.status === "processing").length}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">Processing</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {steps.filter(s => s.status === "failed").length}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">Failed</div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}