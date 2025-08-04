import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, ExternalLink, Search, Filter, Calendar, TrendingUp, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUsername } from "@/hooks/useUsername";

interface ExternalTransactionHistoryProps {
  className?: string;
}

export default function ExternalTransactionHistory({ className }: ExternalTransactionHistoryProps) {
  const { toast } = useToast();
  const { username } = useUsername();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  // Fetch external transactions only
  const { data: externalTransactions = [], isLoading } = useQuery({
    queryKey: ["/api/transactions", username, "external"],
    refetchInterval: 1000,
  });

  // Filter external transactions (those with external addresses)
  const filteredTransactions = externalTransactions.filter((tx: any) => {
    // Only show external transfers (not internal A->B or B->A)
    const isExternal = tx.toAddress && !tx.toAddress.includes("Wallet") && !tx.direction;
    
    if (!isExternal) return false;
    
    // Apply filters
    const matchesSearch = !searchTerm || 
      tx.toAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.transactionHash?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || tx.status === statusFilter;
    
    const matchesDate = dateFilter === "all" || (() => {
      const txDate = new Date(tx.createdAt);
      const now = new Date();
      const daysDiff = Math.floor((now.getTime() - txDate.getTime()) / (1000 * 60 * 60 * 24));
      
      switch (dateFilter) {
        case "today": return daysDiff === 0;
        case "week": return daysDiff <= 7;
        case "month": return daysDiff <= 30;
        default: return true;
      }
    })();
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  // Calculate metrics
  const totalTransactions = filteredTransactions.length;
  const successfulTransactions = filteredTransactions.filter((tx: any) => tx.status === "success").length;
  const totalAmount = filteredTransactions
    .filter((tx: any) => tx.status === "success")
    .reduce((sum: number, tx: any) => sum + parseFloat(tx.amount || "0"), 0);
  const successRate = totalTransactions > 0 ? (successfulTransactions / totalTransactions * 100).toFixed(1) : "0";

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    try {
      // Prepare CSV data with detailed external transaction information
      const csvData = filteredTransactions.map((tx: any, index: number) => ({
        "Transaction #": `#${String(index + 1).padStart(4, '0')}`,
        "Date": new Date(tx.createdAt).toISOString().slice(0, 19).replace('T', ' '),
        "Status": tx.status.toUpperCase(),
        "Type": getTransactionLabel(tx),
        "From Wallet": tx.fromWallet || "Unknown",
        "To Address": tx.toAddress,
        "Amount": `${tx.amount || "0"} tokens`,
        "Network": tx.network?.toUpperCase() || "UNKNOWN",
        "Transaction Hash": tx.transactionHash || "Pending",
        "Gas Used": tx.gasUsed || "N/A",
        "Error Message": tx.errorMessage || "",
        "Transaction Type": tx.transactionType || "standard",
        "Replacement Hash": tx.replacementHash || ""
      }));

      // Convert to CSV
      if (csvData.length === 0) {
        toast({
          title: "No Data",
          description: "No external transactions available for download",
          variant: "destructive",
        });
        return;
      }

      const headers = Object.keys(csvData[0]);
      const csvContent = [
        headers.join(','),
        ...csvData.map(row => headers.map(header => `"${row[header as keyof typeof row]}"`).join(','))
      ].join('\n');

      // Download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `external-transactions-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "✅ Export Complete",
        description: `Downloaded ${filteredTransactions.length} external transactions`,
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export external transaction history",
        variant: "destructive",
      });
    } finally {
      setDownloadingCsv(false);
    }
  };

  const getTransactionLabel = (tx: any) => {
    if (tx.transactionType === "replaced") return "REPLACED";
    if (tx.transactionType === "cancelled") return "CANCELLED";
    if (tx.transactionType === "retried") return "RETRIED";
    return "EXTERNAL";
  };

  const getStatusColor = (status: string, transactionType?: string) => {
    if (transactionType === "replaced") return "text-blue-500 bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-700";
    if (transactionType === "cancelled") return "text-orange-500 bg-orange-50 border-orange-200 dark:bg-orange-950 dark:border-orange-700";
    if (transactionType === "retried") return "text-purple-500 bg-purple-50 border-purple-200 dark:bg-purple-950 dark:border-purple-700";
    
    switch (status) {
      case "success":
        return "text-green-500 bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-700";
      case "pending":
        return "text-yellow-500 bg-yellow-50 border-yellow-200 dark:bg-yellow-950 dark:border-yellow-700";
      case "failed":
        return "text-red-500 bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-700";
      default:
        return "text-gray-500 bg-gray-50 border-gray-200 dark:bg-gray-950 dark:border-gray-700";
    }
  };

  return (
    <Card className={`${className} bg-gray-800 border-gray-700`}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-white">
          <div className="flex items-center">
            <ExternalLink className="text-green-400 text-xl mr-3" />
            External Transaction History
          </div>
          <Button
            onClick={handleDownloadCsv}
            disabled={downloadingCsv || filteredTransactions.length === 0}
            className="bg-green-600 hover:bg-green-700 text-white"
            size="sm"
            data-testid="button-download-external-csv"
          >
            <Download className="w-4 h-4 mr-2" />
            {downloadingCsv ? "Exporting..." : "Export CSV"}
          </Button>
        </CardTitle>
        
        {/* Metrics Dashboard */}
        <div className="grid grid-cols-4 gap-4 mt-4">
          <div className="bg-gray-700 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-green-400">{totalTransactions}</div>
            <div className="text-xs text-gray-400">Total External</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-blue-400">{successfulTransactions}</div>
            <div className="text-xs text-gray-400">Successful</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-purple-400">{totalAmount.toFixed(4)}</div>
            <div className="text-xs text-gray-400">Total Amount</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-yellow-400">{successRate}%</div>
            <div className="text-xs text-gray-400">Success Rate</div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {/* Filters */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="space-y-2">
            <Label className="text-white">Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by address or hash..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-gray-700 border-gray-600 text-white"
                data-testid="input-search-external"
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label className="text-white">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-gray-700 border-gray-600">
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label className="text-white">Date Range</Label>
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-gray-700 border-gray-600">
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">Last 7 days</SelectItem>
                <SelectItem value="month">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator className="bg-gray-600 mb-4" />

        {/* Transaction List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="text-center py-8">
              <Clock className="w-8 h-8 mx-auto text-gray-400 animate-spin mb-2" />
              <p className="text-gray-400">Loading external transactions...</p>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="text-center py-8">
              <ExternalLink className="w-12 h-12 mx-auto text-gray-400 mb-4" />
              <p className="text-gray-400 text-lg font-medium">No External Transactions</p>
              <p className="text-gray-500 text-sm">External transfers will appear here when you send to external wallets</p>
            </div>
          ) : (
            filteredTransactions.map((tx: any, index: number) => (
              <div
                key={tx.id}
                className="bg-gray-700 rounded-lg p-4 border border-gray-600 hover:border-gray-500 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <span className="text-xs font-mono text-gray-400 bg-gray-800 px-2 py-1 rounded">
                      #{String(index + 1).padStart(4, '0')}
                    </span>
                    <Badge className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(tx.status, tx.transactionType)}`}>
                      {getTransactionLabel(tx)}
                    </Badge>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400">To:</span>
                    <p className="text-white font-mono text-xs break-all">
                      {tx.toAddress}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-400">Amount:</span>
                    <p className="text-white font-semibold">
                      {tx.amount} tokens
                    </p>
                  </div>
                </div>
                
                {tx.transactionHash && (
                  <div className="mt-2 text-xs">
                    <span className="text-gray-400">Hash:</span>
                    <p className="text-blue-400 font-mono break-all">
                      {tx.transactionHash}
                    </p>
                  </div>
                )}
                
                {tx.errorMessage && (
                  <div className="mt-2 text-xs text-red-400 bg-red-950 p-2 rounded">
                    {tx.errorMessage}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}