import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Loader2, Smartphone, X, Check } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { verifyTotpSchema, type VerifyTotpData } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

export const TwoFactorSetup = () => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const { toast } = useToast();

  const form = useForm<VerifyTotpData>({
    resolver: zodResolver(verifyTotpSchema),
    defaultValues: {
      token: ''
    }
  });

  const startSetup = async () => {
    try {
      setIsSettingUp(true);
      const res = await apiRequest("POST", "/api/2fa/setup");
      const data = await res.json();
      setQrCodeDataUrl(data.qrCode);
      setSecret(data.secret);
      setIsSettingUp(false);
    } catch (error) {
      toast({
        title: "Setup failed",
        description: error instanceof Error ? error.message : "Failed to start 2FA setup",
        variant: "destructive",
      });
      setIsSettingUp(false);
    }
  };

  const onSubmit = async (data: VerifyTotpData) => {
    try {
      setIsVerifying(true);
      const res = await apiRequest("POST", "/api/2fa/verify", data);
      
      if (res.ok) {
        setSetupComplete(true);
        toast({
          title: "2FA enabled",
          description: "Two-factor authentication has been successfully enabled for your account",
          variant: "default",
          className: "bg-success text-white"
        });
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || "Verification failed");
      }
    } catch (error) {
      toast({
        title: "Verification failed",
        description: error instanceof Error ? error.message : "Failed to verify 2FA token",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const disable2FA = async () => {
    try {
      const res = await apiRequest("POST", "/api/2fa/disable");
      
      if (res.ok) {
        setSetupComplete(false);
        setQrCodeDataUrl(null);
        setSecret(null);
        toast({
          title: "2FA disabled",
          description: "Two-factor authentication has been disabled for your account",
          variant: "default",
        });
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to disable 2FA");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to disable 2FA",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-heading text-secondary flex items-center">
          <Smartphone className="mr-2 h-5 w-5" />
          Two-Factor Authentication
        </CardTitle>
        <CardDescription>
          Add an extra layer of security to your account by requiring a code from your authenticator app
        </CardDescription>
      </CardHeader>
      <CardContent>
        {setupComplete ? (
          <div className="flex flex-col items-center space-y-4 py-4">
            <div className="bg-success/20 w-16 h-16 rounded-full flex items-center justify-center">
              <Check className="h-8 w-8 text-success" />
            </div>
            <p className="text-center">
              Two-factor authentication is enabled for your account. You will need to enter a verification code when you sign in.
            </p>
          </div>
        ) : qrCodeDataUrl ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center space-y-4">
              <p className="text-sm text-muted-foreground text-center mb-2">
                Scan this QR code with your authenticator app (like Google Authenticator, Authy, or Microsoft Authenticator)
              </p>
              <div className="border border-gray-200 p-2 rounded-md bg-white">
                <img src={qrCodeDataUrl} alt="QR Code for 2FA" width={200} height={200} />
              </div>
              
              <div className="mt-2 w-full max-w-xs">
                <Label htmlFor="secret" className="text-xs text-muted-foreground">
                  If you can't scan the QR code, enter this code manually:
                </Label>
                <div className="relative mt-1">
                  <Input 
                    id="secret" 
                    value={secret || ''}
                    readOnly
                    className="pr-10 font-mono text-sm"
                  />
                  <Button 
                    size="sm"
                    variant="ghost"
                    className="absolute right-0 top-0 h-full aspect-square p-0"
                    onClick={() => {
                      if (secret) {
                        navigator.clipboard.writeText(secret);
                        toast({
                          title: "Copied to clipboard",
                          variant: "default",
                        });
                      }
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-copy"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                  </Button>
                </div>
              </div>
            </div>
            
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-6">
              <div>
                <Label htmlFor="token">
                  Verification code from your authenticator app
                </Label>
                <Input 
                  id="token"
                  maxLength={6}
                  placeholder="000000"
                  className="font-mono text-center text-lg tracking-widest"
                  {...form.register("token")}
                />
                {form.formState.errors.token && (
                  <p className="text-sm text-destructive mt-1">{form.formState.errors.token.message}</p>
                )}
              </div>
              
              <div className="flex space-x-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setQrCodeDataUrl(null);
                    setSecret(null);
                  }}
                  disabled={isVerifying}
                  className="flex-1"
                >
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
                <Button type="submit" disabled={isVerifying} className="flex-1">
                  {isVerifying ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Verify
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-4 py-4">
            <p className="text-center text-muted-foreground">
              Two-factor authentication adds an extra layer of security to your account. When enabled, you'll need to provide a verification code from your authenticator app along with your password when logging in.
            </p>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex justify-center border-t pt-4">
        {setupComplete ? (
          <Button variant="destructive" onClick={disable2FA}>
            Disable 2FA
          </Button>
        ) : !qrCodeDataUrl ? (
          <Button onClick={startSetup} disabled={isSettingUp}>
            {isSettingUp ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Setting up...
              </>
            ) : (
              <>
                Enable 2FA
              </>
            )}
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
};