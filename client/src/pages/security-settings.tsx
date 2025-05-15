import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { TwoFactorSetup } from "@/components/security/two-factor-setup";
import { FingerprintSetup } from "@/components/security/fingerprint-setup";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Helmet } from "react-helmet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Fingerprint, Smartphone, Lock } from "lucide-react";

export default function SecuritySettingsPage() {
  const { user, isLoading } = useAuth();

  // Redirect to login page if not authenticated
  if (!isLoading && !user) {
    return <Redirect to="/auth" />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>Security Settings - The Traffic Plans Company</title>
        <meta name="description" content="Manage your account security settings including two-factor authentication and fingerprint login" />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow flex flex-col">
        <div className="max-w-4xl mx-auto w-full px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-heading font-bold text-secondary flex items-center">
              <Lock className="mr-3 h-6 w-6" />
              Security Settings
            </h1>
            <p className="text-muted-foreground mt-2">
              Manage your account security preferences and authentication methods
            </p>
          </div>
          
          <Tabs defaultValue="2fa" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="2fa" className="flex items-center">
                <Smartphone className="h-4 w-4 mr-2" />
                Two-Factor Authentication
              </TabsTrigger>
              <TabsTrigger value="fingerprint" className="flex items-center">
                <Fingerprint className="h-4 w-4 mr-2" />
                Fingerprint Authentication
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="2fa" className="mt-4">
              <TwoFactorSetup />
            </TabsContent>
            
            <TabsContent value="fingerprint" className="mt-4">
              <FingerprintSetup />
            </TabsContent>
          </Tabs>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}