import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Key, Upload } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ImportForm {
  privateKeyA: string;
  privateKeyB: string;
}

export default function PrivateKeyImport() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showKeys, setShowKeys] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ImportForm>();

  const importMutation = useMutation({
    mutationFn: async (data: ImportForm) => {
      const response = await apiRequest("POST", "/api/wallets/import", {
        ...data,
        username: "default_user"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallets", "default_user"] });
      queryClient.invalidateQueries({ queryKey: ["system-logs", "default_user"] });
      reset();
      toast({
        title: "Keys Imported",
        description: "Private keys imported and encrypted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ImportForm) => {
    importMutation.mutate(data);
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Key className="text-green-500 text-xl mr-3" />
          Import Private Keys
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label className="text-gray-300 mb-2">Wallet A Private Key</Label>
            <Input
              {...register("privateKeyA", { required: "Private key is required" })}
              type={showKeys ? "text" : "password"}
              placeholder="Enter private key for Wallet A"
              className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            />
            {errors.privateKeyA && (
              <p className="text-red-400 text-sm mt-1">{errors.privateKeyA.message}</p>
            )}
          </div>

          <div>
            <Label className="text-gray-300 mb-2">Wallet B Private Key</Label>
            <Input
              {...register("privateKeyB", { required: "Private key is required" })}
              type={showKeys ? "text" : "password"}
              placeholder="Enter private key for Wallet B"
              className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            />
            {errors.privateKeyB && (
              <p className="text-red-400 text-sm mt-1">{errors.privateKeyB.message}</p>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="showKeys"
              checked={showKeys}
              onChange={(e) => setShowKeys(e.target.checked)}
              className="rounded"
            />
            <Label htmlFor="showKeys" className="text-sm text-gray-300">
              Show private keys
            </Label>
          </div>

          <Button
            type="submit"
            disabled={importMutation.isPending}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium"
          >
            <Upload className="w-4 h-4 mr-2" />
            {importMutation.isPending ? "Importing..." : "Import Keys"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
