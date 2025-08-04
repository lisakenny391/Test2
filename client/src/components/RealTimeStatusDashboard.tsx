import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Activity, CheckCircle, XCircle, Clock, TrendingUp, Zap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface Transaction {
  id: string;
  status: "pending" | "success" | "failed";
  amount: string;
  direction: string;
  createdAt: string;
  transactionHash?: string;
  errorMessage?: string;
}

interface TransferStats {
  totalTransactions: number;
  successCount: number;
  failureCount: number;
  pendingCount: number;
  successRate: number;
  averageSpeed: number;
  lastTransactionTime?: string;
}

export default function RealTimeStatusDashboard() {
  const [stats, setStats] = useState<TransferStats>({
    totalTransactions: 0,
    successCount: 0,
    failureCount: 0,
    pendingCount: 0,
    successRate: 0,
    averageSpeed: 0
  });

  // Ultra-fast transaction monitoring (0.5 second updates)
  const { data: transactions = [] } = useQuery({
    queryKey: ["transactions", "default_user"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/transactions/default_user");
      return response.json();
    },
    refetchInterval: 500, // 0.5 second updates for real-time status
    staleTime: 100
  });

  const { data: transferStatus } = useQuery({
    queryKey: ["transfers", "status"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/transfers/status");
      return response.json();
    },
    refetchInterval: 500,
    staleTime: 100
  });

  // Calculate real-time statistics
  useEffect(() => {
    if (transactions && transactions.length > 0) {
      const totalTransactions = transactions.length;
      const successCount = transactions.filter((tx: Transaction) => tx.status === "success").length;
      const failureCount = transactions.filter((tx: Transaction) => tx.status === "failed").length;
      const pendingCount = transactions.filter((tx: Transaction) => tx.status === "pending").length;
      const successRate = totalTransactions > 0 ? (successCount / totalTransactions) * 100 : 0;
      
      // Calculate average transaction speed
      const recentTransactions = transactions.slice(-10);
      const avgSpeed = recentTransactions.length > 1 
        ? recentTransactions.reduce((acc: number, tx: Transaction, index: number) => {
            if (index === 0) return acc;
            const current = new Date(tx.createdAt).getTime();
            const previous = new Date(recentTransactions[index - 1].createdAt).getTime();
            return acc + (current - previous);
          }, 0) / (recentTransactions.length - 1) / 1000
        : 0;

      setStats({
        totalTransactions,
        successCount,
        failureCount,
        pendingCount,
        successRate,
        averageSpeed: avgSpeed,
        lastTransactionTime: transactions[0]?.createdAt
      });
    }
  }, [transactions]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "success": return "text-green-500";
      case "failed": return "text-red-500";
      case "pending": return "text-yellow-500";
      default: return "text-gray-500";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "success": return <CheckCircle className="w-4 h-4" />;
      case "failed": return <XCircle className="w-4 h-4" />;
      case "pending": return <Clock className="w-4 h-4 animate-pulse" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Activity className="text-blue-400 text-xl mr-3" />
          Real-Time Status Dashboard
        </CardTitle>
        <p className="text-sm text-gray-400">
          Live transaction monitoring with ultra-fast updates (0.5s refresh)
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-white">{stats.totalTransactions}</div>
            <div className="text-xs text-gray-400">Total Transactions</div>
          </div>
          
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-green-400">{stats.successCount}</div>
            <div className="text-xs text-gray-400">Successful</div>
          </div>
          
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-red-400">{stats.failureCount}</div>
            <div className="text-xs text-gray-400">Failed</div>
          </div>
          
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-yellow-400">{stats.pendingCount}</div>
            <div className="text-xs text-gray-400">Pending</div>
          </div>
        </div>

        {/* Success Rate Progress */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-white">Success Rate</span>
            <span className="text-sm text-gray-400">{stats.successRate.toFixed(1)}%</span>
          </div>
          <Progress 
            value={stats.successRate} 
            className="h-2 bg-gray-700"
          />
        </div>

        {/* Performance Metrics */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-r from-blue-900/30 to-purple-900/30 rounded-lg p-4 border border-blue-500/20">
            <div className="flex items-center space-x-2 mb-2">
              <Zap className="text-yellow-400 w-4 h-4" />
              <span className="text-sm font-medium text-white">Average Speed</span>
            </div>
            <div className="text-lg font-bold text-white">
              {stats.averageSpeed > 0 ? `${stats.averageSpeed.toFixed(1)}s` : "N/A"}
            </div>
            <div className="text-xs text-gray-400">Between transactions</div>
          </div>
          
          <div className="bg-gradient-to-r from-green-900/30 to-blue-900/30 rounded-lg p-4 border border-green-500/20">
            <div className="flex items-center space-x-2 mb-2">
              <TrendingUp className="text-green-400 w-4 h-4" />
              <span className="text-sm font-medium text-white">Transfer Status</span>
            </div>
            <div className="flex items-center space-x-2">
              <Badge 
                variant={transferStatus?.isRunning ? "default" : "secondary"}
                className={transferStatus?.isRunning ? "bg-green-600" : "bg-gray-600"}
              >
                {transferStatus?.isRunning ? "RUNNING" : "STOPPED"}
              </Badge>
              {transferStatus?.isEmergencyStopped && (
                <Badge variant="destructive" className="bg-red-600">
                  EMERGENCY STOP
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Recent Transactions Queue */}
        <div>
          <h4 className="text-sm font-medium text-white mb-3">Transaction Queue (Latest 5)</h4>
          <div className="space-y-2">
            {transactions?.slice(0, 5).map((tx: Transaction) => (
              <div 
                key={tx.id}
                className="flex items-center justify-between bg-gray-700 rounded p-3"
              >
                <div className="flex items-center space-x-3">
                  <div className={getStatusColor(tx.status)}>
                    {getStatusIcon(tx.status)}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white">
                      {tx.direction.replace("_", " → ")}
                    </div>
                    <div className="text-xs text-gray-400">
                      {tx.amount} tokens
                    </div>
                  </div>
                </div>
                
                <div className="text-right">
                  <Badge 
                    variant="outline" 
                    className={`text-xs ${getStatusColor(tx.status)}`}
                  >
                    {tx.status.toUpperCase()}
                  </Badge>
                  <div className="text-xs text-gray-400 mt-1">
                    {new Date(tx.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            ))}
            
            {(!transactions || transactions.length === 0) && (
              <div className="text-center py-4 text-gray-400">
                No transactions yet
              </div>
            )}
          </div>
        </div>

        {/* Last Transaction Info */}
        {stats.lastTransactionTime && (
          <div className="bg-gray-900 rounded p-3 border border-gray-600">
            <div className="text-xs text-gray-400">Last Transaction</div>
            <div className="text-sm text-white">
              {new Date(stats.lastTransactionTime).toLocaleString()}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}