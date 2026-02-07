"use client";

import { $api } from "@/lib/orpc";
import { User } from "@/server/context";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { redirect, usePathname, useRouter } from "next/navigation";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

// Create the context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider props
interface AuthProviderProps {
  children: ReactNode;
}

// Auth provider component
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const authCheck = useMutation($api.users.getCurrentUser.mutationOptions({}));
  const authLogin = useMutation($api.auth.login.mutationOptions({}));
  const authLogout = useMutation($api.auth.logout.mutationOptions({}));

  const router = useRouter();
  const pathname = usePathname();

  // Check if user is authenticated on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await authCheck.mutateAsync({});

        if (user) {
          setUser(user.user);
        }
      } catch (error) {
        // console.error("Auth check failed:", error);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Redirect to login if not authenticated and not loading
  useEffect(() => {
    if (!isLoading && !user && pathname !== "/login") {
      router.push("/login");
    }
  }, [isLoading, user, router, pathname]);

  // Redirect to home if already authenticated and on login page
  useEffect(() => {
    if (!isLoading && user && pathname === "/login") {
      router.push("/");
    }
  }, [isLoading, user, router, pathname]);

  // Login function
  const login = async () => {
    setIsLoading(true);
    try {
      const data = await authLogin.mutateAsync({});
      redirect(data.url);
    } catch (error) {
      console.error("Login failed:", error);
      throw new Error("Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  // Logout function
  const logout = async () => {
    setIsLoading(true);
    try {
      await authLogout.mutateAsync({});
      setUser(null);
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      // Still redirect even if logout fails
      setUser(null);
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  };

  // Context value
  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
  };

  // Show loading spinner in the center of the page
  if (isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-zinc-50">
        <CircleNotchIcon className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  // Show nothing while redirecting (unless we're already on the login page)
  if (!user && pathname !== "/login") {
    return null;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook to use auth context
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
