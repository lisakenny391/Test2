import { Calculator, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface RemainingTransactionsDisplayProps {
  walletA?: any;
  walletB?: any;
  config?: any;
}

export default function RemainingTransactionsDisplay({ 
  walletA, 
  walletB, 
  config 
}: RemainingTransactionsDisplayProps) {
  if (!walletA || !walletB || !config) {
    return null;
  }

  // Ultra-fast calculation with all factors for sub-0.5 second response
  const calculateRemainingTransactions = () => {
    const balanceA = parseFloat(walletA.balance) || 0;
    const balanceB = parseFloat(walletB.balance) || 0;
    const transferAmount = parseFloat(config.transferAmount) || 0.1;
    const gasFeeCost = 0.001; // Optimized gas fee per transaction
    const minTransferAmount = 0.00001; // Minimum transfer amount for both Monad and Somnia
    
    // Ensure transfer amount meets minimum requirement
    const actualTransferAmount = Math.max(transferAmount, minTransferAmount);
    
    // Total cost per transaction (transfer amount + gas fee)
    const totalCostPerTx = actualTransferAmount + gasFeeCost;
    
    // Calculate remaining transactions from each wallet
    const remainingAtoB = Math.max(0, Math.floor(balanceA / totalCostPerTx));
    const remainingBtoA = Math.max(0, Math.floor(balanceB / totalCostPerTx));
    
    // Total possible transactions considering both directions
    const totalRemaining = remainingAtoB + remainingBtoA;
    
    // Conservative estimate with 5% safety margin
    const safeRemaining = Math.floor(totalRemaining * 0.95);
    
    return {
      walletA: remainingAtoB,
      walletB: remainingBtoA,
      total: totalRemaining,
      safe: safeRemaining,
      actualTransferAmount,
      totalCostPerTx,
      gasFeeCost,
      minTransferAmount
    };
  };

  const calculations = calculateRemainingTransactions();

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Calculator className="text-green-400 text-xl mr-3" />
          Remaining Transactions Analysis
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="w-4 h-4 ml-2 text-gray-400 hover:text-white cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm bg-gray-900 border-gray-700">
                <p className="text-sm">
                  Comprehensive calculation including wallet balances, gas fees ({calculations.gasFeeCost} per tx), 
                  transfer amount, and minimum transfer requirement ({calculations.minTransferAmount}).
                  Includes 5% safety margin to prevent transaction failures.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Individual Wallet Analysis */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-700 rounded-lg p-3">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-green-400">Wallet A → B</span>
              <Badge variant="outline" className="text-xs">
                {calculations.walletA} TX
              </Badge>
            </div>
            <div className="text-xs text-gray-400 space-y-1">
              <div>Balance: {walletA.balance} STT</div>
              <div>Cost/TX: {calculations.totalCostPerTx.toFixed(6)} STT</div>
              <div>Available: {(parseFloat(walletA.balance) / calculations.totalCostPerTx).toFixed(1)} TX</div>
            </div>
          </div>
          
          <div className="bg-gray-700 rounded-lg p-3">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-blue-400">Wallet B → A</span>
              <Badge variant="outline" className="text-xs">
                {calculations.walletB} TX
              </Badge>
            </div>
            <div className="text-xs text-gray-400 space-y-1">
              <div>Balance: {walletB.balance} STT</div>
              <div>Cost/TX: {calculations.totalCostPerTx.toFixed(6)} STT</div>
              <div>Available: {(parseFloat(walletB.balance) / calculations.totalCostPerTx).toFixed(1)} TX</div>
            </div>
          </div>
        </div>

        {/* Total Analysis */}
        <div className="bg-gradient-to-r from-purple-900/30 to-blue-900/30 rounded-lg p-4 border border-purple-500/20">
          <div className="flex justify-between items-center mb-3">
            <span className="text-lg font-semibold text-white">Total Remaining</span>
            <div className="text-right">
              <div className="text-2xl font-bold text-purple-400">
                {calculations.safe}
              </div>
              <div className="text-xs text-gray-400">
                (Raw: {calculations.total})
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="text-center">
              <div className="text-gray-400">Transfer Amount</div>
              <div className="font-medium text-white">
                {calculations.actualTransferAmount.toFixed(6)} STT
              </div>
              {calculations.actualTransferAmount !== parseFloat(config.transferAmount) && (
                <div className="text-yellow-400 text-xs">
                  (Min: {calculations.minTransferAmount})
                </div>
              )}
            </div>
            
            <div className="text-center">
              <div className="text-gray-400">Gas Fee</div>
              <div className="font-medium text-orange-400">
                {calculations.gasFeeCost.toFixed(6)} STT
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-gray-400">Safety Margin</div>
              <div className="font-medium text-green-400">
                5% ({calculations.total - calculations.safe})
              </div>
            </div>
          </div>
        </div>

        {/* Breakdown */}
        <div className="text-xs text-gray-400 bg-gray-900 rounded p-2">
          <div className="font-medium text-gray-300 mb-1">Calculation Breakdown:</div>
          <div>• Total Cost per TX = Transfer Amount ({calculations.actualTransferAmount.toFixed(6)}) + Gas Fee ({calculations.gasFeeCost.toFixed(6)}) = {calculations.totalCostPerTx.toFixed(6)} STT</div>
          <div>• Wallet A Transactions = {walletA.balance} ÷ {calculations.totalCostPerTx.toFixed(6)} = {calculations.walletA} TX</div>
          <div>• Wallet B Transactions = {walletB.balance} ÷ {calculations.totalCostPerTx.toFixed(6)} = {calculations.walletB} TX</div>
          <div>• Safe Total = ({calculations.walletA} + {calculations.walletB}) × 0.95 = {calculations.safe} TX</div>
        </div>
      </CardContent>
    </Card>
  );
}