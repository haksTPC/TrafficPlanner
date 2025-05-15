import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Fingerprint, Loader2, Info, Shield, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { 
  startRegistration, 
  startAuthentication 
} from "@simplewebauthn/browser";

type Authenticator = {
  id: number;
  credentialID: string;
  deviceType: string;
  createdAt: string;
};

export const FingerprintSetup = () => {
  const [authenticators, setAuthenticators] = useState<Authenticator[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const { toast } = useToast();

  // Load registered authenticators on component mount
  useEffect(() => {
    loadAuthenticators();
  }, []);

  const loadAuthenticators = async () => {
    try {
      setIsLoading(true);
      const res = await apiRequest("GET", "/api/webauthn/authenticators");
      const data = await res.json();
      setAuthenticators(data.authenticators || []);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load authenticators",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const registerFingerprint = async () => {
    try {
      setIsRegistering(true);
      
      // 1. Get registration options from the server
      const optionsRes = await apiRequest("GET", "/api/webauthn/registration-options");
      const options = await optionsRes.json();
      
      // 2. Start the registration process in the browser
      const attResp = await startRegistration(options);
      
      // 3. Send the response to the server to verify and complete registration
      const verificationRes = await apiRequest("POST", "/api/webauthn/register", attResp);
      
      if (verificationRes.ok) {
        toast({
          title: "Success",
          description: "Fingerprint registered successfully",
          variant: "default",
          className: "bg-success text-white",
        });
        
        // Reload authenticators
        loadAuthenticators();
      } else {
        const errorData = await verificationRes.json();
        throw new Error(errorData.message || "Registration failed");
      }
    } catch (error) {
      console.error(error);
      
      // Handle different error types
      if (error.name === 'AbortError') {
        toast({
          title: "Registration cancelled",
          description: "You cancelled the fingerprint registration",
          variant: "default",
        });
      } else if (error.name === 'NotAllowedError') {
        toast({
          title: "Permission denied",
          description: "The browser denied permission to use the fingerprint reader",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Registration failed",
          description: error instanceof Error ? error.message : "Failed to register fingerprint",
          variant: "destructive",
        });
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const verifyFingerprint = async () => {
    try {
      setIsVerifying(true);
      
      // 1. Get authentication options from the server
      const optionsRes = await apiRequest("GET", "/api/webauthn/authentication-options");
      const options = await optionsRes.json();
      
      // 2. Start the authentication process in the browser
      const authResp = await startAuthentication(options);
      
      // 3. Send the response to the server to verify authentication
      const verificationRes = await apiRequest("POST", "/api/webauthn/authenticate", authResp);
      
      if (verificationRes.ok) {
        toast({
          title: "Success",
          description: "Fingerprint authentication successful",
          variant: "default",
          className: "bg-success text-white",
        });
      } else {
        const errorData = await verificationRes.json();
        throw new Error(errorData.message || "Authentication failed");
      }
    } catch (error) {
      console.error(error);
      
      // Handle different error types
      if (error.name === 'AbortError') {
        toast({
          title: "Authentication cancelled",
          description: "You cancelled the fingerprint authentication",
          variant: "default",
        });
      } else if (error.name === 'NotAllowedError') {
        toast({
          title: "Permission denied",
          description: "The browser denied permission to use the fingerprint reader",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Authentication failed",
          description: error instanceof Error ? error.message : "Failed to authenticate fingerprint",
          variant: "destructive",
        });
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const removeAuthenticator = async (id: number) => {
    try {
      const res = await apiRequest("DELETE", `/api/webauthn/authenticators/${id}`);
      
      if (res.ok) {
        toast({
          title: "Success",
          description: "Authenticator removed successfully",
          variant: "default",
        });
        
        // Remove from local state
        setAuthenticators(authenticators.filter(auth => auth.id !== id));
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to remove authenticator");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to remove authenticator",
        variant: "destructive",
      });
    }
  };

  // Check if the device supports WebAuthn
  const isWebAuthnSupported = () => {
    return typeof window !== 'undefined' && 
      window.PublicKeyCredential !== undefined && 
      typeof window.PublicKeyCredential === 'function';
  };

  // Check if the device has a platform authenticator (like fingerprint sensor)
  const isPlatformAuthenticatorAvailable = async () => {
    if (!isWebAuthnSupported()) return false;
    
    // @ts-ignore - This is a new API that TypeScript doesn't know about yet
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-heading text-secondary flex items-center">
          <Fingerprint className="mr-2 h-5 w-5" />
          Fingerprint Authentication
        </CardTitle>
        <CardDescription>
          Use your device's fingerprint reader to sign in securely without a password
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !isWebAuthnSupported() ? (
          <div className="flex flex-col items-center space-y-4 py-4 text-center">
            <Info className="h-12 w-12 text-orange-500" />
            <p>Your browser does not support fingerprint authentication.</p>
            <p className="text-sm text-muted-foreground">Try using a modern browser like Chrome, Firefox, Edge, or Safari.</p>
          </div>
        ) : authenticators.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Registered devices</h3>
              <Button size="sm" variant="ghost" onClick={loadAuthenticators}>
                Refresh
              </Button>
            </div>
            <div className="space-y-2">
              {authenticators.map((auth) => (
                <div key={auth.id} className="flex items-center justify-between p-3 border rounded-md">
                  <div className="flex items-center">
                    <Shield className="h-5 w-5 mr-3 text-primary" />
                    <div>
                      <p className="text-sm font-medium">
                        {auth.deviceType === 'platform' ? 'Built-in sensor' : 'Security key'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Added on {new Date(auth.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="text-destructive hover:text-destructive/80"
                    onClick={() => removeAuthenticator(auth.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
            
            <div className="flex justify-center mt-4">
              <Button 
                variant="outline" 
                className="w-full max-w-xs"
                onClick={verifyFingerprint}
                disabled={isVerifying}
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Test Authentication
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-4 py-4">
            <p className="text-center text-muted-foreground">
              Use your device's fingerprint reader or other biometric authentication to log in securely without typing your password.
            </p>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex justify-center border-t pt-4">
        {authenticators.length === 0 && (
          <Button 
            onClick={registerFingerprint}
            disabled={isRegistering}
          >
            {isRegistering ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Registering...
              </>
            ) : (
              <>
                <Fingerprint className="mr-2 h-4 w-4" />
                Register Fingerprint
              </>
            )}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};