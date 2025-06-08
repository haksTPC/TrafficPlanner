import { Logo } from "./logo";
import { useState } from "react";
import { LoginModal } from "./login-modal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { User, LogOut, Shield, ClipboardList, Home, Settings, UserCog } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation } from "wouter";
import { NotificationBell } from "./notifications";

export function Header() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();
  const [location] = useLocation();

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

  const isActive = (path: string) => {
    return location === path;
  };

  const navLinkClass = (path: string) => {
    return `text-white transition-colors flex items-center px-3 py-2 text-sm rounded-md ${
      isActive(path)
        ? "bg-primary/20 font-medium"
        : "hover:bg-secondary-foreground/20"
    }`;
  };

  return (
    <header className="bg-secondary text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex justify-between items-center">
        <div className="flex items-center">
          <Link to="/">
            <Logo />
          </Link>
          
          {user && (
            <nav className="ml-6 hidden md:flex items-center space-x-1">
              <Link to="/" className={navLinkClass("/")}>
                <Home className="h-4 w-4 mr-2" />
                Home
              </Link>
              <Link to="/jobs" className={navLinkClass("/jobs")}>
                <ClipboardList className="h-4 w-4 mr-2" />
                My Jobs
              </Link>
              <Link to="/settings" className={navLinkClass("/settings")}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Link>
              {user?.role === "admin" && (
                <Link to="/admin" className={navLinkClass("/admin")}>
                  <UserCog className="h-4 w-4 mr-2" />
                  Admin
                </Link>
              )}
            </nav>
          )}
        </div>
        
        <div>
          {user ? (
            <div className="flex items-center gap-4">
              <NotificationBell />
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
