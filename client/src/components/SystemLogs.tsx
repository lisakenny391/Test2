import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal } from "lucide-react";
// Removed username authentication
import { apiRequest } from "@/lib/queryClient";

export default function SystemLogs() {
  const username = 'default_user'; // No authentication needed
  
  const { data: logs } = useQuery({
    queryKey: ["system-logs", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/system-logs/${username}`);
      return response.json();
    },
    refetchInterval: 2000, // Ultra-fast 2 second refresh for real-time logs
    staleTime: 1000, // Consider logs stale after 1 second for maximum freshness
  });

  const formatTimestamp = (timestamp: string | Date) => {
    return new Date(timestamp).toLocaleTimeString("en-US", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case "success": return "✓";
      case "error": return "✗";
      case "warning": return "⚠";
      case "info": return "→";
      default: return "•";
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "success": return "text-green-400";
      case "error": return "text-red-400";
      case "warning": return "text-yellow-400";
      case "info": return "text-blue-400";
      default: return "text-gray-400";
    }
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Terminal className="text-green-500 text-xl mr-3" />
          System Logs
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="bg-gray-900 rounded-lg p-4 max-h-48 font-mono text-xs">
          {logs && logs.length > 0 ? (
            <div className="space-y-1">
              {logs.map((log: any) => (
                <div key={log.id} className={`${getLevelColor(log.level)}`}>
                  [{formatTimestamp(log.createdAt)}] {getLevelIcon(log.level)} {log.message}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-gray-500 text-center py-4">
              No system logs available
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
