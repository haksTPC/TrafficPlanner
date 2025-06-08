import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { TwoFactorSetup } from "@/components/security/two-factor-setup";
import { FingerprintSetup } from "@/components/security/fingerprint-setup";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Helmet } from "react-helmet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateUserProfileSchema, changePasswordSchema, type UpdateUserProfileData, type ChangePasswordData } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { 
  User, 
  Lock, 
  Mail, 
  Phone, 
  KeyRound, 
  Fingerprint, 
  Smartphone, 
  Settings as SettingsIcon,
  Loader2,
  Check
} from "lucide-react";

export default function SettingsPage() {
  const { user, isLoading } = useAuth();
  const { toast } = useToast();

  // Redirect to login page if not authenticated
  if (!isLoading && !user) {
    return <Redirect to="/auth" />;
  }

  // Show loading if still checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const profileForm = useForm<UpdateUserProfileData>({
    resolver: zodResolver(updateUserProfileSchema),
    defaultValues: {
      email: user?.email || "",
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      phone: user?.phone || "",
      companyName: user?.companyName || "",
      abn: user?.abn || "",
      billingAddress: user?.billingAddress || "",
    }
  });

  const passwordForm = useForm<ChangePasswordData>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    }
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: UpdateUserProfileData) => {
      const response = await apiRequest("PUT", "/api/user/profile", data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to update profile");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully",
        className: "bg-success text-white",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: ChangePasswordData) => {
      const response = await apiRequest("PUT", "/api/user/password", data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to change password");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Password changed",
        description: "Your password has been changed successfully",
        className: "bg-success text-white",
      });
      passwordForm.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onProfileSubmit = (data: UpdateUserProfileData) => {
    updateProfileMutation.mutate(data);
  };

  const onPasswordSubmit = (data: ChangePasswordData) => {
    changePasswordMutation.mutate(data);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>Settings - The Traffic Plans Company</title>
        <meta name="description" content="Manage your account settings, personal information, and security preferences" />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow flex flex-col">
        <div className="max-w-4xl mx-auto w-full px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-heading font-bold text-secondary flex items-center">
              <SettingsIcon className="mr-3 h-6 w-6" />
              Account Settings
            </h1>
            <p className="text-muted-foreground mt-2">
              Manage your personal information, security preferences, and account settings
            </p>
          </div>
          
          <Tabs defaultValue="profile" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-8">
              <TabsTrigger value="profile" className="flex items-center">
                <User className="h-4 w-4 mr-2" />
                Profile
              </TabsTrigger>
              <TabsTrigger value="password" className="flex items-center">
                <KeyRound className="h-4 w-4 mr-2" />
                Password
              </TabsTrigger>
              <TabsTrigger value="security" className="flex items-center">
                <Lock className="h-4 w-4 mr-2" />
                Security
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="profile" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-heading text-secondary flex items-center">
                    <User className="mr-2 h-5 w-5" />
                    Personal Information
                  </CardTitle>
                  <CardDescription>
                    Update your personal details and contact information
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">
                          First Name
                        </Label>
                        <Input
                          id="firstName"
                          type="text"
                          {...profileForm.register("firstName")}
                          placeholder="Enter your first name"
                        />
                        {profileForm.formState.errors.firstName && (
                          <p className="text-sm text-destructive">
                            {profileForm.formState.errors.firstName.message}
                          </p>
                        )}
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="lastName">
                          Last Name
                        </Label>
                        <Input
                          id="lastName"
                          type="text"
                          {...profileForm.register("lastName")}
                          placeholder="Enter your last name"
                        />
                        {profileForm.formState.errors.lastName && (
                          <p className="text-sm text-destructive">
                            {profileForm.formState.errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email" className="flex items-center">
                        <Mail className="mr-2 h-4 w-4" />
                        Email Address
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        {...profileForm.register("email")}
                        placeholder="Enter your email address"
                      />
                      {profileForm.formState.errors.email && (
                        <p className="text-sm text-destructive">
                          {profileForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="flex items-center">
                        <Phone className="mr-2 h-4 w-4" />
                        Mobile Number
                      </Label>
                      <Input
                        id="phone"
                        type="tel"
                        {...profileForm.register("phone")}
                        placeholder="Enter your mobile number"
                      />
                      {profileForm.formState.errors.phone && (
                        <p className="text-sm text-destructive">
                          {profileForm.formState.errors.phone.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="companyName">
                        Company Name
                      </Label>
                      <Input
                        id="companyName"
                        type="text"
                        {...profileForm.register("companyName")}
                        placeholder="Enter your company name"
                      />
                      {profileForm.formState.errors.companyName && (
                        <p className="text-sm text-destructive">
                          {profileForm.formState.errors.companyName.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="abn">
                        ABN (Australian Business Number)
                      </Label>
                      <Input
                        id="abn"
                        type="text"
                        {...profileForm.register("abn")}
                        placeholder="Enter your ABN"
                      />
                      {profileForm.formState.errors.abn && (
                        <p className="text-sm text-destructive">
                          {profileForm.formState.errors.abn.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="billingAddress">
                        Billing Address
                      </Label>
                      <Input
                        id="billingAddress"
                        type="text"
                        {...profileForm.register("billingAddress")}
                        placeholder="Enter your billing address"
                      />
                      {profileForm.formState.errors.billingAddress && (
                        <p className="text-sm text-destructive">
                          {profileForm.formState.errors.billingAddress.message}
                        </p>
                      )}
                    </div>
                    
                    <div className="flex justify-end pt-4">
                      <Button 
                        type="submit" 
                        disabled={updateProfileMutation.isPending}
                        className="min-w-[120px]"
                      >
                        {updateProfileMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Updating...
                          </>
                        ) : (
                          <>
                            <Check className="mr-2 h-4 w-4" />
                            Update Profile
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="password" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-heading text-secondary flex items-center">
                    <KeyRound className="mr-2 h-5 w-5" />
                    Change Password
                  </CardTitle>
                  <CardDescription>
                    Update your account password to keep your account secure
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">
                        Current Password
                      </Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        {...passwordForm.register("currentPassword")}
                        placeholder="Enter your current password"
                      />
                      {passwordForm.formState.errors.currentPassword && (
                        <p className="text-sm text-destructive">
                          {passwordForm.formState.errors.currentPassword.message}
                        </p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">
                        New Password
                      </Label>
                      <Input
                        id="newPassword"
                        type="password"
                        {...passwordForm.register("newPassword")}
                        placeholder="Enter your new password"
                      />
                      {passwordForm.formState.errors.newPassword && (
                        <p className="text-sm text-destructive">
                          {passwordForm.formState.errors.newPassword.message}
                        </p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">
                        Confirm New Password
                      </Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        {...passwordForm.register("confirmPassword")}
                        placeholder="Confirm your new password"
                      />
                      {passwordForm.formState.errors.confirmPassword && (
                        <p className="text-sm text-destructive">
                          {passwordForm.formState.errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                    
                    <div className="flex justify-end pt-4">
                      <Button 
                        type="submit" 
                        disabled={changePasswordMutation.isPending}
                        className="min-w-[120px]"
                      >
                        {changePasswordMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Changing...
                          </>
                        ) : (
                          <>
                            <Check className="mr-2 h-4 w-4" />
                            Change Password
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="security" className="mt-4">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl font-heading text-secondary flex items-center">
                      <Lock className="mr-2 h-5 w-5" />
                      Security Settings
                    </CardTitle>
                    <CardDescription>
                      Manage your account security preferences and authentication methods
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Tabs defaultValue="2fa" className="w-full">
                      <TabsList className="grid w-full grid-cols-2 mb-6">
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
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}