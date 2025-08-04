import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertCircle, Clock, ExternalLink, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransactionNotification {
  id: string;
  type: "success" | "failed" | "pending" | "replaced" | "cancelled";
  title: string;
  description: string;
  hash?: string;
  amount?: string;
  network?: string;
  timestamp: Date;
  autoClose?: boolean;
}

interface EnhancedTransactionNotificationProps {
  notifications: TransactionNotification[];
  onDismiss: (id: string) => void;
  onViewExplorer?: (hash: string, network: string) => void;
}

export default function EnhancedTransactionNotification({ 
  notifications, 
  onDismiss, 
  onViewExplorer 
}: EnhancedTransactionNotificationProps) {
  const [visibleNotifications, setVisibleNotifications] = useState<TransactionNotification[]>([]);

  useEffect(() => {
    setVisibleNotifications(notifications);
    
    // Auto-dismiss notifications after 10 seconds if autoClose is true
    notifications.forEach(notification => {
      if (notification.autoClose) {
        setTimeout(() => {
          onDismiss(notification.id);
        }, 10000);
      }
    });
  }, [notifications, onDismiss]);

  const getNotificationStyle = (type: string) => {
    switch (type) {
      case "success":
        return "border-green-500 bg-green-50 dark:bg-green-950 shadow-green-500/20";
      case "failed":
        return "border-red-500 bg-red-50 dark:bg-red-950 shadow-red-500/20";
      case "pending":
        return "border-yellow-500 bg-yellow-50 dark:bg-yellow-950 shadow-yellow-500/20";
      case "replaced":
        return "border-blue-500 bg-blue-50 dark:bg-blue-950 shadow-blue-500/20";
      case "cancelled":
        return "border-orange-500 bg-orange-50 dark:bg-orange-950 shadow-orange-500/20";
      default:
        return "border-gray-500 bg-gray-50 dark:bg-gray-950 shadow-gray-500/20";
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "success":
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case "failed":
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case "pending":
        return <Clock className="w-5 h-5 text-yellow-500 animate-pulse" />;
      case "replaced":
        return <CheckCircle className="w-5 h-5 text-blue-500" />;
      case "cancelled":
        return <AlertCircle className="w-5 h-5 text-orange-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getNotificationBadge = (type: string) => {
    switch (type) {
      case "success":
        return <Badge className="bg-green-600 text-white">✅ SUCCESS</Badge>;
      case "failed":
        return <Badge className="bg-red-600 text-white">❌ FAILED</Badge>;
      case "pending":
        return <Badge className="bg-yellow-600 text-white animate-pulse">⏳ PENDING</Badge>;
      case "replaced":
        return <Badge className="bg-blue-600 text-white">🔄 REPLACED</Badge>;
      case "cancelled":
        return <Badge className="bg-orange-600 text-white">🚫 CANCELLED</Badge>;
      default:
        return <Badge className="bg-gray-600 text-white">• UNKNOWN</Badge>;
    }
  };

  if (visibleNotifications.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-md">
      {visibleNotifications.map((notification, index) => (
        <Card
          key={notification.id}
          className={cn(
            "border-2 shadow-lg transition-all duration-500 animate-in slide-in-from-right",
            getNotificationStyle(notification.type)
          )}
          style={{
            animationDelay: `${index * 100}ms`,
          }}
        >
          <CardContent className="p-4">
            <div className="flex items-start justify-between space-x-3">
              <div className="flex items-start space-x-3 flex-1">
                <div className="flex-shrink-0 mt-0.5">
                  {getNotificationIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                      {notification.title}
                    </h4>
                    {getNotificationBadge(notification.type)}
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mb-2">
                    {notification.description}
                  </p>
                  
                  {/* Transaction Details */}
                  {(notification.amount || notification.network) && (
                    <div className="flex items-center space-x-3 text-xs text-gray-500 dark:text-gray-400 mb-2">
                      {notification.amount && (
                        <span className="font-mono bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                          {notification.amount}
                        </span>
                      )}
                      {notification.network && (
                        <Badge variant="outline" className="text-xs">
                          {notification.network.toUpperCase()}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">
                      {notification.timestamp.toLocaleTimeString()}
                    </span>
                    
                    {notification.hash && onViewExplorer && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onViewExplorer(notification.hash!, notification.network || 'monad')}
                        className="h-6 px-2 text-xs hover:bg-gray-200 dark:hover:bg-gray-700"
                      >
                        <ExternalLink className="w-3 h-3 mr-1" />
                        Explorer
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDismiss(notification.id)}
                className="h-6 w-6 p-0 hover:bg-gray-200 dark:hover:bg-gray-700"
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}