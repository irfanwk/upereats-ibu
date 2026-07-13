"use client";
import { useState, useEffect } from "react";
import { LogOut, User } from "lucide-react";

interface NavbarProps {
  collapsed: boolean;
}

export default function Navbar({ collapsed }: NavbarProps) {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogout = () => {
    if (confirm("Apakah Anda yakin ingin logout?")) {
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
  };

  if (!user) return null; // Jangan tampilkan jika belum login

  return (
    <nav className={`bg-background border-b border-border px-6 py-3 flex justify-between items-center shadow-sm fixed top-0 right-0 z-50 transition-all duration-300 ${
      collapsed ? 'left-16' : 'left-64'
    }`}>
      <div className="flex items-center space-x-4">
        <h1 className="text-xl font-bold text-foreground">UPEReats</h1>
        {/* Tambah menu navigasi jika perlu */}
      </div>
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2 text-muted-foreground">
          <User size={18} />
          <span className="font-medium">{user.full_name}</span>
          <span className="text-xs bg-muted px-2 py-1 rounded uppercase text-foreground">{user.role}</span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center space-x-1 text-muted-foreground hover:text-foreground transition"
        >
          <LogOut size={18} />
          <span className="text-sm">Logout</span>
        </button>
      </div>
    </nav>
  );
}