import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, ArrowRight, ArrowLeft, RefreshCw } from "lucide-react";
import { web3Service } from "@/lib/web3";

export default function TransferExplanation() {
  const currentNetwork = web3Service.getCurrentNetwork();
  
  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Info className="text-blue-400 text-xl mr-3" />
          How Transfers Work
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-gray-700 rounded-lg p-4 space-y-3">
          <h4 className="font-medium text-blue-400">Automated Transfer System</h4>
          <div className="space-y-2 text-sm text-gray-300">
            <div className="flex items-center space-x-2">
              <Badge variant="outline" className="text-green-400 border-green-400">Wallet A</Badge>
              <ArrowRight className="w-4 h-4 text-yellow-400" />
              <Badge variant="outline" className="text-purple-400 border-purple-400">Wallet B</Badge>
              <span className="text-gray-400">(Direction A→B)</span>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant="outline" className="text-purple-400 border-purple-400">Wallet B</Badge>
              <ArrowLeft className="w-4 h-4 text-yellow-400" />
              <Badge variant="outline" className="text-green-400 border-green-400">Wallet A</Badge>
              <span className="text-gray-400">(Direction B→A)</span>
            </div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4 space-y-3">
          <h4 className="font-medium text-yellow-400">Transfer Settings</h4>
          <div className="space-y-2 text-sm text-gray-300">
            <div className="flex justify-between">
              <span>Minimum Interval:</span>
              <span className="text-yellow-400">0.2 seconds</span>
            </div>
            <div className="flex justify-between">
              <span>Current Network:</span>
              <span className="text-blue-400">{currentNetwork.name}</span>
            </div>
            <div className="flex justify-between">
              <span>Currency:</span>
              <span className="text-green-400">{currentNetwork.currency}</span>
            </div>
            <div className="flex justify-between">
              <span>Transfer Direction:</span>
              <span className="text-purple-400">Configurable (A→B or B→A)</span>
            </div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4 space-y-3">
          <h4 className="font-medium text-orange-400">How to Deposit Funds</h4>
          <div className="space-y-2 text-sm text-gray-300">
            <p>1. Copy a wallet address using the copy button</p>
            <p>2. Send {currentNetwork.currency} tokens to that address</p>
            <p>3. Click the refresh button to update balance</p>
            <p>4. Configure transfer settings and start automated transfers</p>
          </div>
        </div>

        <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-3">
          <div className="flex items-start space-x-2">
            <RefreshCw className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-blue-300">
              <strong>Note:</strong> The system automatically alternates transfers between Wallet A and Wallet B based on your configured direction and interval settings.
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}