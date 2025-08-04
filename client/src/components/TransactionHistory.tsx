import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Download, ExternalLink } from "lucide-react";
import { web3Service } from "@/lib/web3";
import { useToast } from "@/hooks/use-toast";
import TransactionStatusIndicator from "./TransactionStatusIndicator";
// Removed username authentication
import { apiRequest } from "@/lib/queryClient";

export default function TransactionHistory() {
  const { toast } = useToast();
  const username = 'default_user'; // No authentication needed

  const { data: transactions } = useQuery({
    queryKey: ["transactions", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/transactions/${username}`);
      return response.json();
    },
    refetchInterval: 1000, // Ultra-fast 1 second refresh
    staleTime: 500, // Consider data stale after 0.5 seconds for maximum freshness
  });

  const formatTimestamp = (timestamp: string | Date) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  // Enhanced transaction type labeling with replacement handling
  const getTransactionLabel = (tx: any) => {
    // Check for enhanced transaction types first
    if (tx.transactionType === "replaced") {
      return "REPLACED"; // Transaction was replaced
    }
    if (tx.transactionType === "cancelled") {
      return "CANCELLED"; // Transaction was cancelled
    }
    if (tx.transactionType === "retried") {
      return "RETRIED"; // Transaction was retried due to nonce conflict
    }
    
    // Standard labeling
    if (tx.toAddress && !tx.toAddress.includes("Wallet")) {
      return "EXTERNAL"; // External wallet transfer
    }
    if (tx.direction === "A_TO_B") {
      return "A→B"; // Internal A to B
    }
    if (tx.direction === "B_TO_A") {
      return "B→A"; // Internal B to A
    }
    return "INTERNAL"; // Default internal
  };

  const getTransactionDescription = (tx: any) => {
    const label = getTransactionLabel(tx);
    
    // Enhanced descriptions for different transaction types
    if (label === "REPLACED") {
      return `Transaction replaced by network`;
    }
    if (label === "CANCELLED") {
      return `Transaction cancelled by network`;
    }
    if (label === "RETRIED") {
      return `Transaction retried (nonce conflict resolved)`;
    }
    if (label === "EXTERNAL") {
      return `Transfer to ${tx.toAddress.slice(0, 8)}...`;
    }
    return `Internal transfer ${label}`;
  };

  const handleExport = () => {
    if (!transactions || transactions.length === 0) {
      toast({
        title: "❌ No Data",
        description: "No transactions to export.",
        variant: "destructive",
      });
      return;
    }

    // Enhanced CSV with numbered transactions and better labeling
    const csvContent = [
      "Number,Timestamp,Type,From,To,Amount,Network,Status,Transaction Hash,Gas Used,Description",
      ...transactions.map((tx: any, index: number) => [
        `#${String(index + 1).padStart(4, '0')}`, // Numbered transactions with leading zeros
        new Date(tx.createdAt).toISOString(),
        getTransactionLabel(tx),
        tx.fromAddress || "N/A",
        tx.toAddress || "N/A", 
        `${tx.amount}`,
        tx.network || "SOMNIA",
        tx.status,
        tx.transactionHash || "PENDING",
        tx.gasUsed || "0.001",
        getTransactionDescription(tx)
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockchain-transactions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({
      title: "✅ Export Complete",
      description: `Downloaded ${transactions.length} numbered transactions as CSV`,
    });
  };



  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center text-white">
            <History className="text-primary text-xl mr-3" />
            Recent Transactions
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExport}
            className="text-primary hover:text-blue-300 text-sm"
          >
            <Download className="w-4 h-4 mr-1" />
            Export
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-80">
          {transactions && transactions.length > 0 ? (
            <div className="space-y-3">
              {transactions.map((tx: any, index: number) => (
                <div key={tx.id} className="bg-gray-700 rounded-lg p-3 transition-all duration-300 hover:bg-gray-600 hover:scale-[1.01]">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <TransactionStatusIndicator 
                        status={tx.status as "pending" | "success" | "failed"}
                        isAutomatic={tx.isAutomatic}
                        transactionNumber={transactions.length - index}
                      />
                      <div className="flex items-center space-x-2">
                        <span className="text-xs bg-gray-600 px-2 py-1 rounded text-yellow-400 font-mono">
                          #{String(transactions.length - index).padStart(4, '0')}
                        </span>
                        <span className="text-sm font-medium text-white">
                          {getTransactionLabel(tx)}
                        </span>
                        <span className="text-xs text-gray-400">
                          {getTransactionDescription(tx)}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-gray-400">
                      {formatTimestamp(tx.createdAt)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Amount:</span>
                    <span className={tx.status === "success" ? "text-green-400" : "text-gray-300"}>
                      {web3Service.formatAmount(tx.amount)} MON
                    </span>
                  </div>

                  {tx.status === "success" && tx.transactionHash && (
                    <div className="flex justify-between text-sm items-center">
                      <span className="text-gray-400">Hash:</span>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs">
                          {web3Service.formatAddress(tx.transactionHash)}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => web3Service.openInExplorer('tx', tx.transactionHash)}
                          className="text-primary hover:text-blue-300 p-1 h-auto"
                          title="View on Monad Explorer"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {tx.status === "failed" && tx.errorMessage && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Error:</span>
                      <span className="text-red-400 text-xs truncate max-w-32">
                        {tx.errorMessage}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-400 py-8">
              <p className="text-sm">No transactions yet</p>
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
