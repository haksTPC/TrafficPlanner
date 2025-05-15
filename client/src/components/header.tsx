import { Logo } from "./logo";
import { useState } from "react";
import { LoginModal } from "./login-modal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { User, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

export function Header() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        toast({
          title: "Logged out successfully",
          description: "You have been logged out of your account",
          className: "bg-success text-white",
        });
      },
    });
  };

  return (
    <header className="bg-secondary text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex justify-between items-center">
        <Link to="/">
          <Logo />
        </Link>
        <div>
          {user ? (
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium hidden sm:inline-block">
                {user.email}
              </span>
              <Button
                onClick={handleLogout}
                variant="ghost"
                className="text-white hover:text-primary transition-colors"
                size="sm"
              >
                <LogOut className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => setIsModalOpen(true)}
              variant="ghost"
              className="text-white hover:text-primary transition-colors"
              size="sm"
            >
              <User className="h-4 w-4 mr-1" />
              Login
            </Button>
          )}
        </div>
      </div>
      <LoginModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </header>
  );
}
