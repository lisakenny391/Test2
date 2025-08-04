import { cn } from "@/lib/utils";

interface TransactionStatusIndicatorProps {
  status: "pending" | "success" | "failed";
  isAutomatic?: boolean;
  transactionNumber?: number;
}

export default function TransactionStatusIndicator({ 
  status, 
  isAutomatic = false, 
  transactionNumber 
}: TransactionStatusIndicatorProps) {
  const getStatusStyles = () => {
    switch (status) {
      case "pending":
        return {
          icon: "⏳",
          dot: "bg-yellow-500 animate-pulse shadow-yellow-500/50 shadow-lg",
          ring: "border-yellow-400 animate-pulse"
        };
      case "success":
        return {
          icon: "✅",
          dot: "bg-green-500 shadow-green-500/50 shadow-lg animate-bounce",
          ring: "border-green-400"
        };
      case "failed":
        return {
          icon: "❌",
          dot: "bg-red-500 shadow-red-500/50 shadow-lg animate-shake",
          ring: "border-red-400 animate-pulse"
        };
      default:
        return {
          icon: "⚪",
          dot: "bg-gray-500",
          ring: "border-gray-400"
        };
    }
  };

  const { icon, dot, ring } = getStatusStyles();

  return (
    <div className="flex items-center space-x-3">
      {/* Transaction Number */}
      {transactionNumber && (
        <div className="flex items-center space-x-2">
          <span className="text-xs font-mono text-gray-400 bg-gray-800 px-2 py-1 rounded transition-all duration-300 hover:bg-gray-700">
            #{String(transactionNumber).padStart(3, '0')}
          </span>
        </div>
      )}
      
      {/* Status Indicator */}
      <div className="relative flex items-center space-x-2">
        <span className="text-sm transition-transform duration-300 hover:scale-110">{icon}</span>
        <div className={cn(
          "w-3 h-3 rounded-full transition-all duration-300",
          dot
        )}>
          <div className={cn(
            "absolute inset-0 rounded-full border-2 transition-all duration-300",
            ring
          )}></div>
        </div>
      </div>

      {/* Auto Transfer Badge */}
      {isAutomatic && (
        <div className="relative">
          <span className="text-xs bg-purple-600 text-white px-2 py-1 rounded-full animate-pulse transition-all duration-300 hover:bg-purple-500">
            🤖 AUTO
          </span>
          <div className="absolute -top-1 -right-1 w-2 h-2 bg-purple-400 rounded-full animate-ping"></div>
        </div>
      )}
    </div>
  );
}