import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Info, Eye, ExternalLink } from "lucide-react";
import { web3Service } from "@/lib/web3";

interface WalletStatusProps {
  onShowPrivateKey?: (walletId: string, walletName: string) => void;
}

export default function WalletStatus({ onShowPrivateKey }: WalletStatusProps) {
  const { data: wallets } = useQuery({
    queryKey: ["/api/wallets"],
    refetchInterval: 10000,
  });

  const walletA = wallets?.find((w: any) => w.name === "Wallet A");
  const walletB = wallets?.find((w: any) => w.name === "Wallet B");

  const WalletCard = ({ wallet, name }: { wallet: any; name: string }) => (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium text-green-400">{name}</h3>
        <Badge className="bg-green-600 text-black">Active</Badge>
      </div>
      <div className="bg-gray-700 rounded-lg p-4 space-y-2">
        <div className="flex justify-between text-sm items-center">
          <span className="text-gray-400">Address:</span>
          <div className="flex items-center space-x-1">
            <span className="font-mono text-xs">
              {wallet?.address ? web3Service.formatAddress(wallet.address) : "N/A"}
            </span>
            {wallet?.address && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => web3Service.openInExplorer('address', wallet.address)}
                className="text-primary hover:text-blue-300 p-1 h-auto"
                title="View on Monad Explorer"
              >
                <ExternalLink className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Balance:</span>
          <span className="font-medium">
            {wallet?.balance ? `${web3Service.formatAmount(wallet.balance)} MON` : "0 MON"}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Private Key:</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onShowPrivateKey?.(wallet?.id, name)}
            className="text-primary hover:text-blue-300 text-xs p-0 h-auto"
          >
            <Eye className="w-3 h-3 mr-1" />
            Show
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Info className="text-primary text-xl mr-3" />
          Wallet Status
        </CardTitle>
      </CardHeader>
      <CardContent>
        {walletA ? (
          <WalletCard wallet={walletA} name="Wallet A" />
        ) : (
          <div className="mb-6 text-center text-gray-400">
            <p>Wallet A not found</p>
          </div>
        )}

        {walletB ? (
          <WalletCard wallet={walletB} name="Wallet B" />
        ) : (
          <div className="text-center text-gray-400">
            <p>Wallet B not found</p>
          </div>
        )}

        {!walletA && !walletB && (
          <div className="text-center text-gray-400 py-8">
            <p className="text-sm">No wallets found. Generate or import wallets to get started.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
