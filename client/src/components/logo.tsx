import { TrafficCone } from "lucide-react";

export function Logo() {
  return (
    <div className="flex items-center">
      <div className="bg-primary w-10 h-10 flex items-center justify-center rounded mr-3">
        <TrafficCone className="text-white text-xl" />
      </div>
      <h1 className="font-heading font-bold text-sm sm:text-lg leading-tight">
        THE TRAFFIC<br />PLANS COMPANY
      </h1>
    </div>
  );
}
