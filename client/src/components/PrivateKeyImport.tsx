import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Key, Upload, Eye, EyeOff, Shield, AlertTriangle, CheckCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ImportForm {
  privateKeyA: string;
  privateKeyB: string;
  network: string;
}

export default function PrivateKeyImport() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showKeys, setShowKeys] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState("monad");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const { register, handleSubmit, reset, formState: { errors }, watch } = useForm<ImportForm>({
    defaultValues: {
      network: "monad"
    }
  });

  const privateKeyA = watch("privateKeyA");
  const privateKeyB = watch("privateKeyB");

  // Real-time validation
  const validatePrivateKey = (key: string): boolean => {
    if (!key) return false;
    // Remove 0x prefix if present
    const cleanKey = key.startsWith('0x') ? key.slice(2) : key;
    // Must be exactly 64 hexadecimal characters
    return /^[a-fA-F0-9]{64}$/.test(cleanKey);
  };

  const isPrivateKeyAValid = validatePrivateKey(privateKeyA);
  const isPrivateKeyBValid = validatePrivateKey(privateKeyB);
  const areKeysIdentical = privateKeyA && privateKeyB && privateKeyA === privateKeyB;

  const importMutation = useMutation({
    mutationFn: async (data: ImportForm) => {
      // Clear previous validation errors
      setValidationErrors([]);
      
      const response = await apiRequest("POST", "/api/wallets/import", {
        ...data,
        username: "default_user",
        network: selectedNetwork
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || errorData.details || "Import failed");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/system-logs"] });
      reset();
      setShowKeys(false);
      toast({
        title: "Ultra-Secure Import Complete",
        description: `Private keys imported and encrypted with military-grade security on ${selectedNetwork.toUpperCase()} network.`,
      });
    },
    onError: (error: any) => {
      const errorMessage = error.message || "Failed to import private keys";
      setValidationErrors([errorMessage]);
      toast({
        title: "Import Failed",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ImportForm) => {
    // Perform final validation
    const errors: string[] = [];
    
    if (!isPrivateKeyAValid) {
      errors.push("Private Key A must be 64 hexadecimal characters");
    }
    
    if (!isPrivateKeyBValid) {
      errors.push("Private Key B must be 64 hexadecimal characters");
    }
    
    if (areKeysIdentical) {
      errors.push("Private keys must be different");
    }
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }
    
    setValidationErrors([]);
    importMutation.mutate({ ...data, network: selectedNetwork });
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Key className="text-green-500 text-xl mr-3" />
          Ultra-Secure Private Key Import
        </CardTitle>
        <p className="text-sm text-gray-400 mt-2">
          Import your existing private keys with military-grade AES-256 encryption
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          
          {/* Network Selection */}
          <div className="space-y-2">
            <Label className="text-white">Target Network</Label>
            <Select value={selectedNetwork} onValueChange={setSelectedNetwork}>
              <SelectTrigger 
                className="bg-gray-700 border-gray-600 text-white"
                data-testid="select-network"
              >
                <SelectValue placeholder="Select network" />
              </SelectTrigger>
              <SelectContent className="bg-gray-700 border-gray-600">
                <SelectItem value="monad">
                  <div className="flex items-center">
                    <span className="mr-2">🔷</span>
                    <span className="text-white">Monad Testnet</span>
                  </div>
                </SelectItem>
                <SelectItem value="somnia">
                  <div className="flex items-center">
                    <span className="mr-2">🌟</span>
                    <span className="text-white">Somnia Testnet</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Private Key A */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-white">Wallet A Private Key</Label>
              <div className="flex items-center space-x-1">
                {privateKeyA && (
                  isPrivateKeyAValid ? (
                    <CheckCircle className="w-4 h-4 text-green-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  )
                )}
              </div>
            </div>
            <div className="relative">
              <Input
                {...register("privateKeyA", { required: "Private key is required" })}
                type={showKeys ? "text" : "password"}
                placeholder="0x... or 64 hex characters"
                className={`bg-gray-700 border-gray-600 text-white placeholder-gray-400 pr-10 ${
                  privateKeyA && !isPrivateKeyAValid ? 'border-red-500' : 
                  privateKeyA && isPrivateKeyAValid ? 'border-green-500' : ''
                }`}
                data-testid="input-private-key-a"
              />
            </div>
            {privateKeyA && !isPrivateKeyAValid && (
              <p className="text-red-400 text-xs">Must be exactly 64 hexadecimal characters</p>
            )}
          </div>

          {/* Private Key B */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-white">Wallet B Private Key</Label>
              <div className="flex items-center space-x-1">
                {privateKeyB && (
                  isPrivateKeyBValid ? (
                    <CheckCircle className="w-4 h-4 text-green-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  )
                )}
              </div>
            </div>
            <div className="relative">
              <Input
                {...register("privateKeyB", { required: "Private key is required" })}
                type={showKeys ? "text" : "password"}
                placeholder="0x... or 64 hex characters"
                className={`bg-gray-700 border-gray-600 text-white placeholder-gray-400 pr-10 ${
                  privateKeyB && !isPrivateKeyBValid ? 'border-red-500' : 
                  privateKeyB && isPrivateKeyBValid ? 'border-green-500' : ''
                }`}
                data-testid="input-private-key-b"
              />
            </div>
            {privateKeyB && !isPrivateKeyBValid && (
              <p className="text-red-400 text-xs">Must be exactly 64 hexadecimal characters</p>
            )}
            {areKeysIdentical && (
              <p className="text-red-400 text-xs">Private keys must be different</p>
            )}
          </div>

          {/* Show Keys Toggle */}
          <div className="flex items-center space-x-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowKeys(!showKeys)}
              className="flex items-center bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600"
            >
              {showKeys ? <EyeOff className="w-4 h-4 mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
              {showKeys ? "Hide Keys" : "Show Keys"}
            </Button>
            <div className="flex items-center text-green-400 text-sm">
              <Shield className="w-4 h-4 mr-1" />
              <span>Military-grade encryption ready</span>
            </div>
          </div>

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Alert className="bg-red-900/20 border-red-600">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              <AlertDescription className="text-red-400">
                <ul className="list-disc list-inside space-y-1">
                  {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* Security Notice */}
          <Alert className="bg-blue-900/20 border-blue-600">
            <Shield className="h-4 w-4 text-blue-400" />
            <AlertDescription className="text-blue-400 text-sm">
              <strong>Ultra-Secure Storage:</strong> Private keys are encrypted with AES-256, 
              PBKDF2 with 100,000 iterations, and browser fingerprinting for maximum security.
            </AlertDescription>
          </Alert>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={
              importMutation.isPending || 
              !isPrivateKeyAValid || 
              !isPrivateKeyBValid || 
              areKeysIdentical ||
              !selectedNetwork
            }
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium disabled:bg-gray-600 disabled:cursor-not-allowed"
            data-testid="button-import-keys"
          >
            <Upload className="w-4 h-4 mr-2" />
            {importMutation.isPending ? (
              <span>Importing & Encrypting...</span>
            ) : (
              <span>Import Keys to {selectedNetwork.toUpperCase()}</span>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
