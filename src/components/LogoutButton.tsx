// src/components/LogoutButton.tsx
"use client";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LogoutButton() {
  return (
    <Button
      variant="ghost"
      size="icon"
      title="Cerrar sesión"
      aria-label="Cerrar sesión"
      onClick={() => signOut({ redirectTo: "/login" })}
    >
      <LogOut className="h-5 w-5 text-gray-600" />
    </Button>
  );
}
