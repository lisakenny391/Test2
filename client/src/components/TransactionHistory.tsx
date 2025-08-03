import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Download, ExternalLink } from "lucide-react";
import { web3Service } from "@/lib/web3";
import { useToast } from "@/hooks/use-toast";
import { useUsername } from "@/hooks/useUsername";
import { apiRequest } from "@/lib/queryClient";

export default function TransactionHistory() {
  const { toast } = useToast();
  const { username } = useUsername();

  const { data: transactions } = useQuery({
    queryKey: ["transactions", username],
    queryFn: async () => {
      if (!username) return [];
      const response = await apiRequest("GET", `/api/transactions/${username}`);
      return response.json();
    },
    enabled: !!username,
    refetchInterval: 10000,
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

  const handleExport = () => {
    if (!transactions || transactions.length === 0) {
      toast({
        title: "No Data",
        description: "No transactions to export.",
        variant: "destructive",
      });
      return;
    }

    const csvContent = [
      "Timestamp,Direction,Amount,Status,Hash,Gas Used",
      ...transactions.map((tx: any) => [
        new Date(tx.createdAt).toISOString(),
        tx.direction === "A_TO_B" ? "A → B" : "B → A",
        `${tx.amount} MON`,
        tx.status,
        tx.transactionHash || "N/A",
        tx.gasUsed || "N/A"
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `monad-transactions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Export Complete",
      description: "Transaction history downloaded as CSV.",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "success": return "bg-green-500";
      case "failed": return "bg-red-500";
      case "pending": return "bg-yellow-500";
      default: return "bg-gray-500";
    }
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
              {transactions.map((tx: any) => (
                <div key={tx.id} className="bg-gray-700 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${getStatusColor(tx.status)}`}></div>
                      <span className="text-sm font-medium">
                        {tx.direction === "A_TO_B" ? "A → B" : "B → A"}
                      </span>
                      {tx.isAutomatic && (
                        <span className="text-xs bg-purple-600 text-white px-1 rounded">AUTO</span>
                      )}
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
