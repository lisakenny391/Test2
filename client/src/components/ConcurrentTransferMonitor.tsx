import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Activity, Zap, Clock, CheckCircle } from "lucide-react";

export default function ConcurrentTransferMonitor() {
  const { data: transferStatus } = useQuery({
    queryKey: ["concurrent-transfers"],
    queryFn: async () => {
      const response = await fetch("/api/transfers/concurrent-status");
      return response.json();
    },
    refetchInterval: 500, // Ultra-fast updates every 0.5 seconds
  });

  const { data: systemStats } = useQuery({
    queryKey: ["system-performance"],
    queryFn: async () => {
      const response = await fetch("/api/system/performance");
      return response.json();
    },
    refetchInterval: 1000,
  });

  const activeTransfers = transferStatus?.active || 0;
  const maxTransfers = transferStatus?.maximum || 10;
  const availableSlots = transferStatus?.available || 10;
  const utilizationPercent = Math.round((activeTransfers / maxTransfers) * 100);

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Activity className="mr-2 h-5 w-5 text-green-400" />
          Concurrent Transfer Monitor
          <Badge 
            className={`ml-2 ${
              activeTransfers > 0 
                ? "bg-green-900/30 text-green-400" 
                : "bg-gray-900/30 text-gray-400"
            }`}
          >
            {activeTransfers > 0 ? "ACTIVE" : "IDLE"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Transfer Capacity */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Transfer Capacity</span>
            <span className="text-white font-mono">
              {activeTransfers}/{maxTransfers}
            </span>
          </div>
          <Progress 
            value={utilizationPercent} 
            className="h-2"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>0%</span>
            <span className={utilizationPercent > 80 ? "text-red-400" : "text-green-400"}>
              {utilizationPercent}% utilized
            </span>
            <span>100%</span>
          </div>
        </div>

        {/* Real-time Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <Zap className="w-4 h-4 text-blue-400 mr-1" />
              <span className="text-xs text-gray-400">Active</span>
            </div>
            <div className="text-lg font-bold text-blue-400">
              {activeTransfers}
            </div>
          </div>
          
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <Clock className="w-4 h-4 text-yellow-400 mr-1" />
              <span className="text-xs text-gray-400">Available</span>
            </div>
            <div className="text-lg font-bold text-yellow-400">
              {availableSlots}
            </div>
          </div>

          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <CheckCircle className="w-4 h-4 text-green-400 mr-1" />
              <span className="text-xs text-gray-400">Success</span>
            </div>
            <div className="text-lg font-bold text-green-400">
              {systemStats?.successRate || "0"}%
            </div>
          </div>
        </div>

        {/* Performance Indicators */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Ultra-Fast Mode</span>
            <Badge className="bg-green-900/30 text-green-400 text-xs">
              0.1s Intervals
            </Badge>
          </div>
          
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Concurrent Processing</span>
            <Badge className="bg-blue-900/30 text-blue-400 text-xs">
              Up to {maxTransfers} Simultaneous
            </Badge>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Bulk Transfer Support</span>
            <Badge className="bg-purple-900/30 text-purple-400 text-xs">
              ✓ Enabled
            </Badge>
          </div>
        </div>

        {/* Status Messages */}
        {activeTransfers === 0 && (
          <div className="text-center py-2">
            <p className="text-gray-400 text-sm">System ready for ultra-fast transfers</p>
            <p className="text-gray-500 text-xs">All transaction types supported simultaneously</p>
          </div>
        )}

        {activeTransfers > 0 && (
          <div className="text-center py-2">
            <p className="text-green-400 text-sm">
              ⚡ Processing {activeTransfers} concurrent transfer{activeTransfers > 1 ? 's' : ''}
            </p>
            <p className="text-gray-500 text-xs">
              Ultra-fast execution in progress
            </p>
          </div>
        )}

        {utilizationPercent > 90 && (
          <div className="text-center py-2 bg-yellow-900/20 rounded">
            <p className="text-yellow-400 text-sm">
              ⚠️ High capacity utilization
            </p>
            <p className="text-gray-500 text-xs">
              New transfers may queue briefly
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}