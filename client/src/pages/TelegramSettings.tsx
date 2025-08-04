import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MessageCircle, Send, AlertCircle, Bell } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function TelegramSettings() {
  const [settings, setSettings] = useState({
    botToken: "",
    chatId: "",
    enabled: false,
    notifyTransactions: true,
    notifyErrors: true,
    notifyBalanceUpdates: false,
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: telegramSettings, isLoading } = useQuery({
    queryKey: ["telegram", "settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/telegram/settings");
      return await response.json();
    },
  });

  useEffect(() => {
    if (telegramSettings) {
      setSettings({
        botToken: telegramSettings.botToken || "",
        chatId: telegramSettings.chatId || "",
        enabled: telegramSettings.enabled || false,
        notifyTransactions: telegramSettings.notifyTransactions ?? true,
        notifyErrors: telegramSettings.notifyErrors ?? true,
        notifyBalanceUpdates: telegramSettings.notifyBalanceUpdates ?? false,
      });
    }
  }, [telegramSettings]);

  const saveSettingsMutation = useMutation({
    mutationFn: async (newSettings: typeof settings) => {
      const response = await apiRequest("POST", "/api/telegram/settings", newSettings);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["telegram", "settings"] });
      toast({
        title: "Success",
        description: "Telegram settings saved successfully!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save settings",
        variant: "destructive",
      });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/telegram/test", {});
      return await response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Success",
          description: "Test message sent successfully! Check your Telegram chat.",
        });
      } else {
        toast({
          title: "Failed",
          description: "Failed to send test message. Please check your settings.",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to test connection",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    saveSettingsMutation.mutate(settings);
  };

  const handleTestConnection = () => {
    if (!settings.enabled || !settings.botToken || !settings.chatId) {
      toast({
        title: "Error",
        description: "Please enable Telegram and provide bot token and chat ID first",
        variant: "destructive",
      });
      return;
    }
    testConnectionMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            Telegram Bot Settings
          </CardTitle>
          <CardDescription>
            Configure Telegram bot notifications for transaction monitoring and system alerts
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable/Disable */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-base">Enable Telegram Notifications</Label>
              <div className="text-sm text-muted-foreground">
                Turn on to receive notifications via Telegram bot
              </div>
            </div>
            <Switch
              checked={settings.enabled}
              onCheckedChange={(enabled) =>
                setSettings({ ...settings, enabled })
              }
              data-testid="switch-telegram-enabled"
            />
          </div>

          <Separator />

          {/* Bot Token */}
          <div className="space-y-2">
            <Label htmlFor="botToken">Bot Token</Label>
            <Input
              id="botToken"
              data-testid="input-bot-token"
              type="password"
              placeholder="Enter your Telegram bot token"
              value={settings.botToken}
              onChange={(e) =>
                setSettings({ ...settings, botToken: e.target.value })
              }
              disabled={!settings.enabled}
            />
            <div className="text-sm text-muted-foreground">
              Create a bot using @BotFather and paste the token here
            </div>
          </div>

          {/* Chat ID */}
          <div className="space-y-2">
            <Label htmlFor="chatId">Chat ID</Label>
            <Input
              id="chatId"
              data-testid="input-chat-id"
              placeholder="Enter your Telegram chat ID"
              value={settings.chatId}
              onChange={(e) =>
                setSettings({ ...settings, chatId: e.target.value })
              }
              disabled={!settings.enabled}
            />
            <div className="text-sm text-muted-foreground">
              Start a chat with your bot and use @userinfobot to get your chat ID
            </div>
          </div>

          <Separator />

          {/* Notification Types */}
          <div className="space-y-4">
            <Label className="text-base">Notification Types</Label>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4" />
                <div>
                  <div className="font-medium">Transaction Notifications</div>
                  <div className="text-sm text-muted-foreground">
                    Get notified about successful and failed transfers
                  </div>
                </div>
              </div>
              <Switch
                checked={settings.notifyTransactions}
                onCheckedChange={(notifyTransactions) =>
                  setSettings({ ...settings, notifyTransactions })
                }
                disabled={!settings.enabled}
                data-testid="switch-notify-transactions"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                <div>
                  <div className="font-medium">Error Notifications</div>
                  <div className="text-sm text-muted-foreground">
                    Get notified about system errors and issues
                  </div>
                </div>
              </div>
              <Switch
                checked={settings.notifyErrors}
                onCheckedChange={(notifyErrors) =>
                  setSettings({ ...settings, notifyErrors })
                }
                disabled={!settings.enabled}
                data-testid="switch-notify-errors"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4" />
                <div>
                  <div className="font-medium">Balance Updates</div>
                  <div className="text-sm text-muted-foreground">
                    Get notified when wallet balances change
                  </div>
                </div>
              </div>
              <Switch
                checked={settings.notifyBalanceUpdates}
                onCheckedChange={(notifyBalanceUpdates) =>
                  setSettings({ ...settings, notifyBalanceUpdates })
                }
                disabled={!settings.enabled}
                data-testid="switch-notify-balance"
              />
            </div>
          </div>

          <Separator />

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleSave}
              disabled={saveSettingsMutation.isPending}
              data-testid="button-save-settings"
              className="flex-1"
            >
              {saveSettingsMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
            <Button
              variant="outline"
              onClick={handleTestConnection}
              disabled={testConnectionMutation.isPending || !settings.enabled}
              data-testid="button-test-connection"
            >
              <Send className="h-4 w-4 mr-2" />
              {testConnectionMutation.isPending ? "Testing..." : "Test"}
            </Button>
          </div>

          {/* Help */}
          <div className="p-4 bg-muted rounded-lg text-sm">
            <p className="font-medium mb-2">How to set up Telegram bot:</p>
            <ol className="space-y-1 list-decimal list-inside text-muted-foreground">
              <li>Message @BotFather on Telegram</li>
              <li>Send /newbot and follow the instructions</li>
              <li>Copy the bot token and paste it above</li>
              <li>Start a chat with your bot</li>
              <li>Message @userinfobot to get your chat ID</li>
              <li>Enable notifications and test the connection</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}