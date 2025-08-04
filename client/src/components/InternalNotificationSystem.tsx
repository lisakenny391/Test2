import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, CheckCircle, AlertTriangle, Info, X, Clock, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Notification {
  id: string;
  type: "success" | "warning" | "info" | "error" | "transfer" | "external";
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  transactionNumber?: number;
  network?: string;
}

export default function InternalNotificationSystem() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isVisible, setIsVisible] = useState(false);

  // Add demo notifications to show the system working
  useEffect(() => {
    const demoNotifications: Notification[] = [
      {
        id: "demo-1",
        type: "success",
        title: "✅ System Ready",
        message: "Blockchain platform initialized successfully",
        timestamp: new Date(Date.now() - 60000),
        read: false,
        network: "SOMNIA"
      },
      {
        id: "demo-2", 
        type: "info",
        title: "ℹ️ Network Status",
        message: "Connected to Somnia testnet - Ready for transfers",
        timestamp: new Date(Date.now() - 30000),
        read: false,
        network: "SOMNIA"
      },
      {
        id: "demo-3",
        type: "transfer",
        title: "⚡ Transfer System",
        message: "Ultra-fast 0.1s interval transfers available",
        timestamp: new Date(Date.now() - 10000),
        read: false
      }
    ];
    setNotifications(demoNotifications);
  }, []);

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "success": return <CheckCircle className="w-4 h-4 text-green-400" />;
      case "warning": return <AlertTriangle className="w-4 h-4 text-yellow-400" />;
      case "error": return <X className="w-4 h-4 text-red-400" />;
      case "transfer": return <Zap className="w-4 h-4 text-blue-400" />;
      case "external": return <Clock className="w-4 h-4 text-purple-400" />;
      default: return <Info className="w-4 h-4 text-blue-400" />;
    }
  };

  const getNotificationBadgeColor = (type: string) => {
    switch (type) {
      case "success": return "bg-green-900/30 text-green-400 border-green-500/20";
      case "warning": return "bg-yellow-900/30 text-yellow-400 border-yellow-500/20";
      case "error": return "bg-red-900/30 text-red-400 border-red-500/20";
      case "transfer": return "bg-blue-900/30 text-blue-400 border-blue-500/20";
      case "external": return "bg-purple-900/30 text-purple-400 border-purple-500/20";
      default: return "bg-gray-900/30 text-gray-400 border-gray-500/20";
    }
  };

  const markAsRead = (id: string) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
  };

  const clearAll = () => {
    setNotifications([]);
    toast({
      title: "🧹 Notifications Cleared",
      description: "All internal notifications have been cleared",
    });
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const addNotification = (notification: Omit<Notification, "id" | "timestamp">) => {
    const newNotification: Notification = {
      ...notification,
      id: `notif-${Date.now()}`,
      timestamp: new Date()
    };
    setNotifications(prev => [newNotification, ...prev]);
  };

  // Expose function globally for other components to use
  useEffect(() => {
    (window as any).addInternalNotification = addNotification;
    return () => {
      delete (window as any).addInternalNotification;
    };
  }, []);

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center text-white">
            <Bell className="mr-2 h-5 w-5 text-blue-400" />
            Internal Notifications
            {unreadCount > 0 && (
              <Badge className="ml-2 bg-red-600 text-white text-xs">
                {unreadCount} new
              </Badge>
            )}
          </CardTitle>
          <div className="flex space-x-2">
            <Button
              onClick={() => setIsVisible(!isVisible)}
              size="sm"
              variant="outline"
              className="border-gray-600 text-gray-300 hover:bg-gray-700"
              data-testid="button-toggle-notifications"
            >
              {isVisible ? "Hide" : "Show"}
            </Button>
            {notifications.length > 0 && (
              <Button
                onClick={clearAll}
                size="sm"
                variant="outline"
                className="border-gray-600 text-gray-300 hover:bg-gray-700"
                data-testid="button-clear-notifications"
              >
                Clear All
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      {isVisible && (
        <CardContent>
          <ScrollArea className="max-h-60">
            {notifications.length > 0 ? (
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <div 
                    key={notification.id}
                    className={`border rounded-lg p-3 transition-all duration-300 cursor-pointer ${
                      notification.read 
                        ? "bg-gray-700/50 border-gray-600" 
                        : "bg-gray-700 border-gray-500 hover:bg-gray-600"
                    }`}
                    onClick={() => markAsRead(notification.id)}
                    data-testid={`notification-${notification.type}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3 flex-1">
                        {getNotificationIcon(notification.type)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-1">
                            <p className="text-sm font-medium text-white truncate">
                              {notification.title}
                            </p>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${getNotificationBadgeColor(notification.type)}`}
                            >
                              {notification.type.toUpperCase()}
                            </Badge>
                            {notification.network && (
                              <Badge variant="outline" className="text-xs bg-blue-900/30 text-blue-400">
                                {notification.network}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mb-1">
                            {notification.message}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">
                              {notification.timestamp.toLocaleTimeString()}
                            </span>
                            {notification.transactionNumber && (
                              <span className="text-xs bg-yellow-900/30 text-yellow-400 px-2 py-1 rounded font-mono">
                                TX #{notification.transactionNumber.toString().padStart(4, '0')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {!notification.read && (
                        <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-2"></div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Bell className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">No notifications yet</p>
                <p className="text-gray-500 text-xs">System events will appear here</p>
              </div>
            )}
          </ScrollArea>
        </CardContent>
      )}
    </Card>
  );
}