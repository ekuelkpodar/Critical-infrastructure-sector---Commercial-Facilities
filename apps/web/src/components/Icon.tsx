import {
  Activity, BarChart3, BedDouble, BookA, BookOpen, Box, Building, Building2, Calculator, Circle, ClipboardCheck, Clapperboard, CloudLightning,
  Construction, Cpu, Database, Dices, EyeOff, FileText, GitBranch, GraduationCap, HardHat, History, Landmark, LayoutDashboard, LayoutGrid,
  LifeBuoy, Lock, Map, MessagesSquare, MonitorSmartphone, Network, RefreshCcw, Rocket, Route, Scale, Share2, ShieldAlert, ShieldCheck,
  ShoppingBag, Siren, Tent, TrendingUp, Trophy, Users, Warehouse, Waypoints, Workflow, Zap, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Activity, BarChart3, BedDouble, BookA, BookOpen, Box, Building, Building2, Calculator, ClipboardCheck, Clapperboard, CloudLightning,
  Construction, Cpu, Database, Dices, EyeOff, FileText, GitBranch, GraduationCap, HardHat, History, Landmark, LayoutDashboard, LayoutGrid,
  LifeBuoy, Lock, Map, MessagesSquare, MonitorSmartphone, Network, RefreshCcw, Rocket, Route, Scale, Share2, ShieldAlert, ShieldCheck,
  ShoppingBag, Siren, Tent, TrendingUp, Trophy, Users, Warehouse, Waypoints, Workflow, Zap,
};

export function Icon({ name, size = 16, className }: { name: string; size?: number; className?: string }) {
  const C = ICONS[name] ?? Circle;
  return <C size={size} className={className} aria-hidden />;
}
